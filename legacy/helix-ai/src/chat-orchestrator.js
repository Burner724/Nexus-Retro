import { getContenders, getJudge, resolveInference, resolveMode } from "./config.js";
import { recordTaskLearning } from "./memory.js";
import { generateText } from "./ollama.js";
import { syncPublicKnowledge } from "./publicKnowledge.js";
import {
  applyJudgement,
  buildScoreboardSnapshot,
  loadScoreboard
} from "./scoreboard.js";
import { truncateText } from "./utils.js";

function highScoreLine(scoreboardSnapshot) {
  if (!scoreboardSnapshot?.leader) {
    return "High score to beat: none yet.";
  }

  return `High score to beat: ${scoreboardSnapshot.leader.label} with ${scoreboardSnapshot.highScore}.`;
}

function publicKnowledgeLine(publicKnowledge) {
  const brief = truncateText(String(publicKnowledge?.brief || "").trim(), 900);
  return brief ? `Fresh public knowledge:\n${brief}` : "";
}

function contenderPrompt({
  brain,
  task,
  scoreboardSnapshot,
  publicKnowledge
}) {
  return [
    `${brain.label} is a Helix chat contender.`,
    highScoreLine(scoreboardSnapshot),
    publicKnowledgeLine(publicKnowledge),
    "Compete honestly. The goal is the strongest user-facing answer.",
    "Return only the final assistant reply.",
    "Keep it concise, helpful, and under 50 words unless the user clearly needs more.",
    `User request:\n${task}`
  ]
    .filter(Boolean)
    .join("\n");
}

function contenderFallbackPrompt({ brain, task, publicKnowledge }) {
  return [
    `${brain.label} is answering a user chat message.`,
    publicKnowledgeLine(publicKnowledge),
    "Return one short helpful assistant reply.",
    "Return only the reply text.",
    `User request:\n${task}`
  ].join("\n");
}

function judgePrompt({
  judge,
  task,
  scoreboardSnapshot,
  publicKnowledge,
  candidateA,
  candidateB
}) {
  return [
    `${judge.label} is the Helix chat judge.`,
    highScoreLine(scoreboardSnapshot),
    publicKnowledgeLine(publicKnowledge),
    "Pick the better answer for accuracy, usefulness, clarity, and trustworthiness.",
    "Return exactly this template with no markdown fences:",
    `WINNER: ${candidateA.brain_id} or ${candidateB.brain_id}`,
    "REASON: one short sentence",
    `User request:\n${task}`,
    `Candidate ${candidateA.brain_label} (${candidateA.brain_id}):\n${candidateA.answer}`,
    `Candidate ${candidateB.brain_label} (${candidateB.brain_id}):\n${candidateB.answer}`
  ]
    .filter(Boolean)
    .join("\n");
}

function judgeFallbackPrompt({ judge, candidateA, candidateB }) {
  return [
    `${judge.label} is the judge.`,
    "Pick the better answer.",
    `Return exactly: WINNER: ${candidateA.brain_id} or ${candidateB.brain_id}`,
    `Answer A (${candidateA.brain_id}): ${candidateA.answer}`,
    `Answer B (${candidateB.brain_id}): ${candidateB.answer}`
  ].join("\n");
}

function normalizeChatAnswer(text) {
  return truncateText(
    String(text || "")
      .replace(/^```[\w-]*\s*/g, "")
      .replace(/```$/g, "")
      .replace(/^\s*(answer|response)\s*:\s*/i, "")
      .trim(),
    1200
  );
}

function resolveChoice(rawValue, contenders) {
  const value = String(rawValue || "").trim().toLowerCase();
  if (!value) {
    return "";
  }

  const exact = contenders.find((brain) => String(brain.id || "").toLowerCase() === value);
  if (exact) {
    return exact.brain_id || exact.id;
  }

  const labelMatch = contenders.find((brain) => {
    const label = String(brain.label || brain.brain_label || "").toLowerCase();
    return label === value;
  });
  if (labelMatch) {
    return labelMatch.brain_id || labelMatch.id;
  }

  const fuzzyMatch = contenders.find((brain) => {
    const id = String(brain.id || brain.brain_id || "").toLowerCase();
    const label = String(brain.label || brain.brain_label || "").toLowerCase();
    return (id && value.includes(id)) || (label && value.includes(label));
  });
  if (fuzzyMatch) {
    return fuzzyMatch.brain_id || fuzzyMatch.id;
  }

  return "";
}

function parseJudgeDecision(text, contenders, judge, config) {
  const winnerMatch = text.match(/WINNER:\s*(.+)/i);
  const reasonMatch = text.match(/REASON:\s*(.+)/i);

  const firstContenderId = contenders[0]?.brain_id || contenders[0]?.id || "";
  const winnerBrainId = resolveChoice(winnerMatch?.[1], contenders) || firstContenderId;
  const loserBrainId =
    contenders.find((brain) => (brain.brain_id || brain.id) !== winnerBrainId)?.brain_id ||
    contenders.find((brain) => (brain.brain_id || brain.id) !== winnerBrainId)?.id ||
    contenders[1]?.brain_id ||
    contenders[1]?.id ||
    winnerBrainId;

  const fallbackWinner =
    contenders.find((brain) => (brain.brain_id || brain.id) === winnerBrainId)?.brain_label ||
    contenders.find((brain) => (brain.brain_id || brain.id) === winnerBrainId)?.label ||
    winnerBrainId;

  return {
    winnerBrainId,
    loserBrainId,
    judgeBrainId: judge.id,
    judgeBrainLabel: judge.label,
    winnerReward: config.judging?.winnerReward ?? 3,
    loserReward: config.judging?.loserReward ?? -1,
    biasReason: truncateText(
      reasonMatch?.[1] || `${fallbackWinner} gave the stronger answer.`,
      160
    ),
    finalAnswer: normalizeChatAnswer(
      contenders.find((brain) => (brain.brain_id || brain.id) === winnerBrainId)?.answer ||
        "No final answer produced."
    ),
    selectedExecution: {
      target: "none",
      shell_command: "",
      reason: ""
    }
  };
}

function contenderPredictBudget(brain) {
  return Math.min(Number(brain?.numPredict ?? 48) || 48, 48);
}

function judgePredictBudget(brain) {
  return Math.min(Number(brain?.numPredict ?? 24) || 24, 24);
}

async function generateContenderAnswers({
  contenders,
  inference,
  task,
  scoreboardSnapshot,
  publicKnowledge,
  requestTimeoutMs
}) {
  const runBrain = async (brain) => {
    let answer = "";

    try {
      answer = await generateText({
        host: inference.host,
        model: brain.model,
        prompt: contenderPrompt({
          brain,
          task,
          scoreboardSnapshot,
          publicKnowledge
        }),
        temperature: brain.temperature,
        numCtx: Math.min(Number(brain.numCtx ?? 768) || 768, 768),
        numPredict: contenderPredictBudget(brain),
        requestTimeoutMs
      });
    } catch {
      answer = await generateText({
        host: inference.host,
        model: brain.model,
        prompt: contenderFallbackPrompt({ brain, task, publicKnowledge }),
        temperature: 0.2,
        numCtx: 384,
        numPredict: 24,
        requestTimeoutMs: Math.min(requestTimeoutMs, 60000)
      });
    }

    return {
      brain_id: brain.id,
      brain_label: brain.label,
      stance: `${brain.label} drafted a direct answer.`,
      answer: normalizeChatAnswer(answer),
      why_judge_should_pick_me: "Best balance of clarity and usefulness.",
      confidence: 80,
      proposed_execution: {
        target: "none",
        shell_command: "",
        reason: ""
      }
    };
  };

  if (inference.target === "local") {
    const outputs = [];
    for (const brain of contenders) {
      outputs.push(await runBrain(brain));
    }
    return outputs;
  }

  return Promise.all(contenders.map((brain) => runBrain(brain)));
}

export async function runChatTask({ task, config, flags }) {
  const contenders = getContenders(config);
  const judge = getJudge(config);
  const mode = resolveMode(config, flags);
  const inference = resolveInference(config, flags, mode);

  if (contenders.length !== 2) {
    throw new Error("Helix chat expects exactly two contender brains.");
  }

  if (!judge) {
    throw new Error("Helix chat requires one judge brain.");
  }

  const scoreboard = loadScoreboard(config);
  const scoreboardSnapshot = buildScoreboardSnapshot(scoreboard);
  const shouldSyncPublicKnowledge =
    config.publicKnowledge?.enabled !== false &&
    (flags.online || inference.target === "vps" || mode === "vps");
  const publicKnowledge = shouldSyncPublicKnowledge
    ? await syncPublicKnowledge({ task, config })
    : { brief: "", entries: [], errors: [] };
  const requestTimeoutMs = config.ollama?.requestTimeoutMs ?? 180000;

  const contenderOutputs = await generateContenderAnswers({
    contenders,
    inference,
    task,
    scoreboardSnapshot,
    publicKnowledge,
    requestTimeoutMs
  });

  let judgeText = "";
  try {
    judgeText = await generateText({
      host: inference.host,
      model: judge.model,
      prompt: judgePrompt({
        judge,
        task,
        scoreboardSnapshot,
        publicKnowledge,
        candidateA: contenderOutputs[0],
        candidateB: contenderOutputs[1]
      }),
      temperature: judge.temperature,
      numCtx: Math.min(Number(judge.numCtx ?? 512) || 512, 512),
      numPredict: judgePredictBudget(judge),
      requestTimeoutMs
    });
  } catch {
    judgeText = await generateText({
      host: inference.host,
      model: judge.model,
      prompt: judgeFallbackPrompt({
        judge,
        candidateA: contenderOutputs[0],
        candidateB: contenderOutputs[1]
      }),
      temperature: 0.2,
      numCtx: 256,
      numPredict: 12,
      requestTimeoutMs: Math.min(requestTimeoutMs, 60000)
    });
  }

  const judgement = parseJudgeDecision(judgeText, contenderOutputs, judge, config);
  const updatedScoreboard = applyJudgement(config, scoreboard, {
    winnerBrainId: judgement.winnerBrainId,
    loserBrainId: judgement.loserBrainId,
    judgeBrainId: judge.id,
    winnerReward: judgement.winnerReward,
    loserReward: judgement.loserReward,
    task,
    reason: judgement.biasReason
  });

  recordTaskLearning(config, {
    task,
    contenders: contenderOutputs,
    judgement
  });

  return {
    mode,
    inference,
    contenders: contenderOutputs,
    judgement,
    execution: null,
    scoreboard: updatedScoreboard,
    publicKnowledge
  };
}
