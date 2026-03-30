import { readJson, writeJson } from "./json-store.js";

const EMPTY_SESSIONS = {
  activeSession: null,
  games: {}
};

export function createSessionManager({ paths, logger }) {
  let sessionCache = null;

  function normalizeStateEntry(slotKey, data) {
    return {
      slot: String(data?.slot || slotKey),
      filePath: data?.filePath || "",
      savedAt: data?.savedAt || null,
      loadedAt: data?.loadedAt || null,
      kind: data?.kind || "manual"
    };
  }

  function normalizeGameStats(data) {
    const rawStates = data?.saveStates && typeof data.saveStates === "object" ? data.saveStates : {};
    const saveStates = Object.fromEntries(
      Object.entries(rawStates)
        .map(([slotKey, entry]) => [slotKey, normalizeStateEntry(slotKey, entry)])
        .filter(([, entry]) => entry.filePath)
    );

    return {
      playCount: Number(data?.playCount || 0),
      lastPlayed: data?.lastPlayed || null,
      totalPlayTimeMs: Number(data?.totalPlayTimeMs || 0),
      lastStateSlot: data?.lastStateSlot || null,
      lastStateSavedAt: data?.lastStateSavedAt || null,
      lastStateLoadedAt: data?.lastStateLoadedAt || null,
      saveStates
    };
  }

  function normalizeSessions(data) {
    return {
      activeSession: data?.activeSession || null,
      games:
        data?.games && typeof data.games === "object"
          ? Object.fromEntries(
              Object.entries(data.games).map(([gameId, stats]) => [gameId, normalizeGameStats(stats)])
            )
          : {}
    };
  }

  async function loadSessions() {
    const sessions = normalizeSessions(await readJson(paths.sessionFile, EMPTY_SESSIONS));
    sessionCache = sessions;
    return structuredClone(sessions);
  }

  async function persist(nextSessions) {
    const normalized = normalizeSessions(nextSessions);
    sessionCache = normalized;
    await writeJson(paths.sessionFile, normalized);
    return structuredClone(normalized);
  }

  async function startGameSession(gameId) {
    const sessions = sessionCache || (await loadSessions());
    const previousStats = normalizeGameStats(sessions.games[gameId] || {});

    sessions.activeSession = {
      gameId,
      startedAt: new Date().toISOString()
    };

    sessions.games[gameId] = {
      ...previousStats,
      playCount: Number(previousStats.playCount || 0) + 1
    };

    logger.info("Started game session.", { gameId });
    return persist(sessions);
  }

  async function endGameSession(gameId) {
    const sessions = sessionCache || (await loadSessions());
    const active = sessions.activeSession;
    const endedAt = new Date().toISOString();

    if (!active || active.gameId !== gameId) {
      return structuredClone(normalizeGameStats(sessions.games[gameId] || {}));
    }

    const startedAt = new Date(active.startedAt).getTime();
    const elapsedMs = Math.max(0, Date.now() - startedAt);
    const previousStats = normalizeGameStats(sessions.games[gameId] || {});

    sessions.games[gameId] = {
      ...previousStats,
      lastPlayed: endedAt,
      totalPlayTimeMs: Number(previousStats.totalPlayTimeMs || 0) + elapsedMs,
      playCount: Number(previousStats.playCount || 1)
    };

    sessions.activeSession = null;
    logger.info("Ended game session.", { gameId, elapsedMs });
    await persist(sessions);
    return structuredClone(sessions.games[gameId]);
  }

  async function recordStateSave(gameId, slot, filePath, kind = "manual") {
    const sessions = sessionCache || (await loadSessions());
    const slotKey = String(slot);
    const savedAt = new Date().toISOString();
    const previousStats = normalizeGameStats(sessions.games[gameId] || {});
    const currentState = previousStats.saveStates[slotKey] || {};

    previousStats.saveStates[slotKey] = {
      ...normalizeStateEntry(slotKey, currentState),
      slot: slotKey,
      filePath,
      savedAt,
      kind
    };
    previousStats.lastStateSlot = slotKey;
    previousStats.lastStateSavedAt = savedAt;
    sessions.games[gameId] = previousStats;

    logger.info("Recorded save state.", {
      gameId,
      slot: slotKey,
      kind
    });
    await persist(sessions);
    return structuredClone(previousStats);
  }

  async function recordStateLoad(gameId, slot, filePath) {
    const sessions = sessionCache || (await loadSessions());
    const slotKey = String(slot);
    const loadedAt = new Date().toISOString();
    const previousStats = normalizeGameStats(sessions.games[gameId] || {});
    const currentState = previousStats.saveStates[slotKey] || {};

    previousStats.saveStates[slotKey] = {
      ...normalizeStateEntry(slotKey, currentState),
      slot: slotKey,
      filePath,
      loadedAt
    };
    previousStats.lastStateSlot = slotKey;
    previousStats.lastStateLoadedAt = loadedAt;
    sessions.games[gameId] = previousStats;

    logger.info("Recorded loaded state.", {
      gameId,
      slot: slotKey
    });
    await persist(sessions);
    return structuredClone(previousStats);
  }

  async function getRecentSessions(limit = 12) {
    const sessions = sessionCache || (await loadSessions());
    return Object.entries(sessions.games)
      .map(([gameId, stats]) => ({
        gameId,
        ...stats
      }))
      .filter((entry) => entry.lastPlayed)
      .sort((left, right) => String(right.lastPlayed).localeCompare(String(left.lastPlayed)))
      .slice(0, limit);
  }

  async function getGameStats(gameId) {
    const sessions = sessionCache || (await loadSessions());
    return structuredClone(normalizeGameStats(sessions.games[gameId] || {}));
  }

  return {
    loadSessions,
    startGameSession,
    endGameSession,
    recordStateSave,
    recordStateLoad,
    getRecentSessions,
    getGameStats
  };
}
