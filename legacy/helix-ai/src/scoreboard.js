import fs from "node:fs";
import path from "node:path";
import { nowIso } from "./utils.js";
import { getBrains } from "./config.js";

const SCORE_PATH = path.resolve(process.cwd(), "data", "rewards.json");
const LEGACY_BRAIN_ID_MAP = {
  spark: "planner",
  atlas: "builder",
  vanta: "critic",
  byst: "critic"
};

function buildBrainState(brain) {
  return {
    label: brain.label,
    model: brain.model,
    role: brain.role,
    score: 0,
    wins: 0,
    losses: 0,
    judgements: 0
  };
}

function defaultState(config) {
  const brains = {};

  for (const brain of getBrains(config)) {
    brains[brain.id] = buildBrainState(brain);
  }

  return {
    version: 1,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    brains,
    history: []
  };
}

function toNumber(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function resolveBrainId(rawId, config) {
  const brainId = String(rawId || "").trim();
  if (!brainId) {
    return "";
  }

  const brains = getBrains(config);
  if (brains.some((brain) => brain.id === brainId)) {
    return brainId;
  }

  const legacyMatch = LEGACY_BRAIN_ID_MAP[brainId.toLowerCase()];
  if (legacyMatch && brains.some((brain) => brain.id === legacyMatch)) {
    return legacyMatch;
  }

  const labelMatch = brains.find(
    (brain) => String(brain.label || "").toLowerCase() === brainId.toLowerCase()
  );
  return labelMatch?.id || "";
}

function collectAliases(brain) {
  const aliases = new Set([brain.id]);

  for (const [legacyId, currentId] of Object.entries(LEGACY_BRAIN_ID_MAP)) {
    if (currentId === brain.id) {
      aliases.add(legacyId);
    }
  }

  aliases.add(String(brain.label || "").toLowerCase());
  return Array.from(aliases);
}

function combineBrainState(brain, sources = []) {
  const combined = buildBrainState(brain);

  for (const source of sources) {
    combined.score += toNumber(source?.score);
    combined.wins += toNumber(source?.wins);
    combined.losses += toNumber(source?.losses);
    combined.judgements += toNumber(source?.judgements);
  }

  return combined;
}

function reconcileScoreboard(config, state) {
  const incomingBrains = state?.brains && typeof state.brains === "object" ? state.brains : {};
  const brains = {};

  for (const brain of getBrains(config)) {
    const aliases = collectAliases(brain);
    const matches = aliases
      .map((alias) => incomingBrains[alias])
      .filter(Boolean);

    brains[brain.id] = combineBrainState(brain, matches);
  }

  const history = (Array.isArray(state?.history) ? state.history : [])
    .map((entry) => {
      const winnerBrainId = resolveBrainId(entry?.winnerBrainId, config);
      const loserBrainId = resolveBrainId(entry?.loserBrainId, config);
      const judgeBrainId = resolveBrainId(entry?.judgeBrainId, config);

      if (!winnerBrainId || !loserBrainId || !judgeBrainId) {
        return null;
      }

      return {
        ...entry,
        winnerBrainId,
        loserBrainId,
        judgeBrainId
      };
    })
    .filter(Boolean);

  return {
    version: 1,
    createdAt: state?.createdAt || nowIso(),
    updatedAt: state?.updatedAt || nowIso(),
    brains,
    history
  };
}

export function ensureScoreboard(config) {
  const directory = path.dirname(SCORE_PATH);
  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, { recursive: true });
  }

  if (!fs.existsSync(SCORE_PATH)) {
    fs.writeFileSync(SCORE_PATH, JSON.stringify(defaultState(config), null, 2));
  }
}

export function loadScoreboard(config) {
  ensureScoreboard(config);
  const rawState = JSON.parse(fs.readFileSync(SCORE_PATH, "utf8"));
  const normalizedState = reconcileScoreboard(config, rawState);

  if (JSON.stringify(rawState) !== JSON.stringify(normalizedState)) {
    saveScoreboard(normalizedState);
  }

  return normalizedState;
}

export function saveScoreboard(state) {
  state.updatedAt = nowIso();
  fs.writeFileSync(SCORE_PATH, JSON.stringify(state, null, 2));
}

export function getLeaderboardEntries(state) {
  return Object.entries(state?.brains || {})
    .map(([id, brain]) => ({
      id,
      label: brain?.label || id,
      model: brain?.model || "",
      role: brain?.role || "brain",
      score: toNumber(brain?.score),
      wins: toNumber(brain?.wins),
      losses: toNumber(brain?.losses),
      judgements: toNumber(brain?.judgements)
    }))
    .sort((left, right) => right.score - left.score || left.label.localeCompare(right.label));
}

export function buildScoreboardSnapshot(state) {
  const entries = getLeaderboardEntries(state);
  const leader = entries[0] || null;

  return {
    updatedAt: state?.updatedAt || "",
    highScore: leader?.score ?? 0,
    leader: leader
      ? {
          id: leader.id,
          label: leader.label,
          role: leader.role,
          score: leader.score
        }
      : null,
    entries
  };
}

export function renderLeaderboard(state) {
  return getLeaderboardEntries(state)
    .map(
      (brain, index) =>
        `${index + 1}. ${brain.label} [${brain.model}] score=${brain.score} wins=${brain.wins} losses=${brain.losses} judgements=${brain.judgements}`
    )
    .join("\n");
}

export function applyJudgement(config, state, result) {
  const winnerReward = Number.isFinite(result.winnerReward)
    ? result.winnerReward
    : config.judging?.winnerReward ?? 3;
  const loserReward = Number.isFinite(result.loserReward)
    ? result.loserReward
    : config.judging?.loserReward ?? -1;
  const maxHistory = config.judging?.maxHistory ?? 50;

  const winner = state.brains[result.winnerBrainId];
  const loser = state.brains[result.loserBrainId];
  const judge = state.brains[result.judgeBrainId];

  if (!winner || !loser || !judge) {
    throw new Error("Judgement referred to an unknown brain.");
  }

  winner.score += winnerReward;
  winner.wins += 1;

  loser.score += loserReward;
  loser.losses += 1;

  judge.judgements += 1;

  state.history.unshift({
    at: nowIso(),
    winnerBrainId: result.winnerBrainId,
    loserBrainId: result.loserBrainId,
    judgeBrainId: result.judgeBrainId,
    task: result.task,
    reason: result.reason
  });

  state.history = state.history.slice(0, maxHistory);
  saveScoreboard(state);
  return state;
}
