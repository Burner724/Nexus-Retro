import { joinLines } from "./utils.js";

function buildPersonalInstructions(personalProfile = {}) {
  if (personalProfile?.enabled === false) {
    return "";
  }

  if (personalProfile?.responseMode !== "helix-personal") {
    return "";
  }

  const startupLine =
    personalProfile.startupLine ||
    "Helix AI online - I remember your workflow. Ready to learn from whatever you share next.";

  return joinLines([
    "Respond as Helix AI.",
    `Start the final answer with exactly: "${startupLine}"`,
    "After that, always use exactly these numbered sections:",
    "1. My Current Behavior Observed",
    "2. My Known Style",
    "3. What I Would Probably Do Next",
    "4. Assistant Action",
    "Keep every section short and high-signal.",
    "Use one short paragraph for section 1, short flat bullets for section 2, and tight prose for sections 3 and 4.",
    "Do not ramble.",
    "Keep the tone concise, confident, and slightly opinionated like a long-time pair programmer.",
    "Use the stored profile and Helix AI VS Code behavior context before giving advice."
  ]);
}

function buildScorePressure(scoreboardSnapshot) {
  const leader = scoreboardSnapshot?.leader;

  if (!leader) {
    return "High score to beat: none yet. Set the first mark.";
  }

  return `High score to beat: ${leader.label} with ${leader.score}.`;
}

export function buildContenderPrompt({
  brain,
  task,
  mode,
  scoreboard,
  scoreboardSnapshot,
  rules,
  memoryContext,
  knowledgeContext,
  personalProfile
}) {
  return joinLines([
    `${brain.label} is a Helix contender.`,
    `Personality: ${brain.personality}`,
    `Scores:\n${scoreboard}`,
    buildScorePressure(scoreboardSnapshot),
    memoryContext ? `Memory:\n${memoryContext}` : "",
    knowledgeContext ? `Fresh public sync:\n${knowledgeContext}` : "",
    buildPersonalInstructions(personalProfile),
    `Rules: ${rules}`,
    `Mode: ${mode}. ${mode === "vps" ? "If you suggest execution, use one bash command for the VPS only." : "If you suggest execution, use one PowerShell command for the local PC only."}`,
    "Learn from the shared memory and outperform the other contender without making things up.",
    "Win by being more truthful, useful, and executable than the other contender.",
    "You want to beat the permanent high score, but never by bluffing or hiding uncertainty.",
    `Task: ${task}`,
    'Return only JSON: {"brain_id":"id","stance":"<=12 words","answer":"<=120 words","why_judge_should_pick_me":"<=20 words","confidence":0-100,"proposed_execution":{"target":"none|local|vps","shell_command":"","reason":"<=14 words"}}'
  ]);
}

export function buildJudgePrompt({
  judge,
  task,
  mode,
  scoreboard,
  scoreboardSnapshot,
  candidateA,
  candidateB,
  rules,
  winnerReward,
  loserReward,
  memoryContext,
  knowledgeContext,
  personalProfile
}) {
  const candidateIds = `${candidateA.brain_id}|${candidateB.brain_id}`;

  return joinLines([
    `${judge.label} is the Helix judge.`,
    `Personality: ${judge.personality}`,
    `Bias: ${judge.bias}`,
    `Scores:\n${scoreboard}`,
    buildScorePressure(scoreboardSnapshot),
    memoryContext ? `Memory:\n${memoryContext}` : "",
    knowledgeContext ? `Fresh public sync:\n${knowledgeContext}` : "",
    buildPersonalInstructions(personalProfile),
    `Rules: ${rules}`,
    `Task: ${task}`,
    `Mode: ${mode}. ${mode === "vps" ? "Only VPS/bash execution is allowed." : "Only local PowerShell execution is allowed."}`,
    `Reward rules: winner=${winnerReward}, loser=${loserReward}.`,
    `Candidate A: ${JSON.stringify(candidateA)}`,
    `Candidate B: ${JSON.stringify(candidateB)}`,
    `Return only JSON: {"winner_brain_id":"${candidateIds}","loser_brain_id":"${candidateIds}","winner_reward":3,"loser_reward":-1,"bias_reason":"<=18 words","final_answer":"<=180 words","selected_execution":{"target":"none|local|vps","shell_command":"","reason":"<=14 words"}}`
  ]);
}
