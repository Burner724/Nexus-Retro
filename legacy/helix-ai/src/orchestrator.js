import { getContenders, getJudge, resolveInference, resolveMode } from "./config.js";
import { executeLocalPowerShell, executeVpsCommand } from "./executor.js";
import { buildPromptMemoryContext, recordTaskLearning } from "./memory.js";
import { generateJson } from "./ollama.js";
import { buildContenderPrompt, buildJudgePrompt } from "./prompts.js";
import { syncPublicKnowledge } from "./publicKnowledge.js";
import {
  applyJudgement,
  buildScoreboardSnapshot,
  loadScoreboard,
  renderLeaderboard
} from "./scoreboard.js";
import { clampNumber } from "./utils.js";

function normalizeCandidate(brain, raw, mode) {
  const confidenceValue = Number(raw?.confidence);
  const target =
    raw?.proposed_execution?.target === "local" ||
    raw?.proposed_execution?.target === "vps"
      ? raw.proposed_execution.target
      : "none";

  return {
    brain_id: brain.id,
    brain_label: brain.label,
    stance: raw?.stance || `${brain.label} is taking a measured approach.`,
    answer: raw?.answer || "No answer produced.",
    why_judge_should_pick_me:
      raw?.why_judge_should_pick_me || "My answer is the strongest fit for the task.",
    confidence:
      Number.isFinite(confidenceValue) && confidenceValue >= 0 && confidenceValue <= 1
        ? clampNumber(confidenceValue * 100, 0, 100, 50)
        : clampNumber(raw?.confidence, 0, 100, 50),
    proposed_execution: {
      target: mode === "vps" && target === "local" ? "none" : target,
      shell_command: raw?.proposed_execution?.shell_command || "",
      reason: raw?.proposed_execution?.reason || ""
    }
  };
}

function normalizeJudgement(raw, contenders, judge, config, mode) {
  const contenderIds = contenders.map((brain) => brain.id);
  const winnerBrainId = contenderIds.includes(raw?.winner_brain_id)
    ? raw.winner_brain_id
    : contenders[0].id;
  const loserBrainId =
    contenderIds.find((brainId) => brainId !== winnerBrainId) || contenders[1].id;

  const proposedTarget =
    raw?.selected_execution?.target === "local" ||
    raw?.selected_execution?.target === "vps"
      ? raw.selected_execution.target
      : "none";

  return {
    winnerBrainId,
    loserBrainId,
    judgeBrainId: judge.id,
    judgeBrainLabel: judge.label,
    winnerReward: clampNumber(
      raw?.winner_reward,
      -100,
      100,
      config.judging?.winnerReward ?? 3
    ),
    loserReward: clampNumber(
      raw?.loser_reward,
      -100,
      100,
      config.judging?.loserReward ?? -1
    ),
    biasReason: raw?.bias_reason || "The winner was more actionable and credible.",
    finalAnswer: raw?.final_answer || "No final answer produced.",
    selectedExecution: {
      target: mode === "vps" && proposedTarget === "local" ? "none" : proposedTarget,
      shell_command: raw?.selected_execution?.shell_command || "",
      reason: raw?.selected_execution?.reason || ""
    }
  };
}

function contenderPredictBudget(brain) {
  return Math.min(Number(brain?.numPredict ?? 220) || 220, 200);
}

function judgePredictBudget(brain) {
  return Math.min(Number(brain?.numPredict ?? 240) || 240, 220);
}

async function generateContenderOutputs({
  contenders,
  inference,
  requestTimeoutMs,
  task,
  mode,
  leaderboard,
  scoreboardSnapshot,
  rules,
  config,
  publicKnowledge
}) {
  const runBrain = async (brain) =>
    generateJson({
      host: inference.host,
      model: brain.model,
      temperature: brain.temperature,
      numCtx: brain.numCtx,
      numPredict: contenderPredictBudget(brain),
      requestTimeoutMs,
      prompt: buildContenderPrompt({
        brain,
        task,
        mode,
        scoreboard: leaderboard,
        scoreboardSnapshot,
        rules,
        memoryContext: buildPromptMemoryContext(config, {
          brainId: brain.id,
          publicKnowledgeEntries: publicKnowledge.entries
        }),
        knowledgeContext: publicKnowledge.brief,
        personalProfile: config.personalProfile
      })
    });

  if (inference.target === "local") {
    const outputs = [];
    for (const brain of contenders) {
      outputs.push(await runBrain(brain));
    }
    return outputs;
  }

  return Promise.all(contenders.map((brain) => runBrain(brain)));
}

async function executeWinnerPlan(judgement, mode, config) {
  const selected = judgement.selectedExecution;
  if (!selected || selected.target === "none" || !selected.shell_command) {
    return null;
  }

  if (mode === "vps" || selected.target === "vps") {
    return executeVpsCommand(selected.shell_command, config);
  }

  return executeLocalPowerShell(selected.shell_command, config);
}

export async function runTask({ task, config, flags }) {
  const contenders = getContenders(config);
  const judge = getJudge(config);
  const mode = resolveMode(config, flags);
  const inference = resolveInference(config, flags, mode);

  if (contenders.length !== 2) {
    throw new Error("Helix AI expects exactly two contender brains.");
  }

  if (!judge) {
    throw new Error("Helix AI requires one judge brain.");
  }

  const scoreboard = loadScoreboard(config);
  const leaderboard = renderLeaderboard(scoreboard);
  const scoreboardSnapshot = buildScoreboardSnapshot(scoreboard);
  const rules = config.update?.rule
    ? `${config.update.rule}\nOnline mode must use VPS execution instead of the local PC.`
    : "Online mode must use VPS execution instead of the local PC.";
  const shouldSyncPublicKnowledge =
    config.publicKnowledge?.enabled !== false &&
    (flags.online || inference.target === "vps" || mode === "vps");
  const publicKnowledge = shouldSyncPublicKnowledge
    ? await syncPublicKnowledge({ task, config })
    : { brief: "", entries: [], errors: [] };
  const requestTimeoutMs = config.ollama?.requestTimeoutMs ?? 90000;

  const contendersRaw = await generateContenderOutputs({
    contenders,
    inference,
    requestTimeoutMs,
    task,
    mode,
    leaderboard,
    scoreboardSnapshot,
    rules,
    config,
    publicKnowledge
  });

  const contenderOutputs = contenders.map((brain, index) =>
    normalizeCandidate(brain, contendersRaw[index], mode)
  );

  const rawJudgement = await generateJson({
    host: inference.host,
    model: judge.model,
    temperature: judge.temperature,
    numCtx: judge.numCtx,
    numPredict: judgePredictBudget(judge),
    requestTimeoutMs,
    prompt: buildJudgePrompt({
      judge,
      task,
      mode,
      scoreboard: leaderboard,
      scoreboardSnapshot,
      candidateA: contenderOutputs[0],
      candidateB: contenderOutputs[1],
      rules,
      winnerReward: config.judging?.winnerReward ?? 3,
      loserReward: config.judging?.loserReward ?? -1,
      memoryContext: buildPromptMemoryContext(config, {
        brainId: judge.id,
        publicKnowledgeEntries: publicKnowledge.entries
      }),
      knowledgeContext: publicKnowledge.brief,
      personalProfile: config.personalProfile
    })
  });

  const judgement = normalizeJudgement(rawJudgement, contenders, judge, config, mode);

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

  const shouldExecute = flags.execute || config.execution?.autoExecute;
  const execution = shouldExecute ? await executeWinnerPlan(judgement, mode, config) : null;

  return {
    mode,
    inference,
    contenders: contenderOutputs,
    judgement,
    execution,
    scoreboard: updatedScoreboard,
    publicKnowledge
  };
}
