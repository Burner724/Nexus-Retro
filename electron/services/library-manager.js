import path from "node:path";
import fs from "fs-extra";
import { readJson, writeJson } from "./json-store.js";
import { SYSTEM_ORDER, SYSTEMS } from "../../src/systems/systems.js";
import {
  cleanTitleFromFilename,
  createGameId,
  normalizeAbsolutePath
} from "../../src/utils/game-utils.js";

async function walkDirectory(directoryPath, callback) {
  if (!(await fs.pathExists(directoryPath))) {
    return;
  }

  const entries = await fs.readdir(directoryPath, { withFileTypes: true });
  for (const entry of entries) {
    const nextPath = path.join(directoryPath, entry.name);
    if (entry.isDirectory()) {
      await walkDirectory(nextPath, callback);
      continue;
    }

    if (entry.isFile()) {
      await callback(nextPath);
    }
  }
}

function buildLibraryGame({
  systemId,
  romPath,
  fileSize,
  metadata,
  sessionStats,
  coverPath,
  screenshotPath
}) {
  const filename = path.basename(romPath);
  const id = createGameId(systemId, romPath);
  const title = metadata?.title || cleanTitleFromFilename(filename);
  const saveStates =
    sessionStats?.saveStates && typeof sessionStats.saveStates === "object"
      ? sessionStats.saveStates
      : {};
  const availableStateSlots = Object.keys(saveStates).sort((left, right) => {
    if (left === "resume") {
      return -1;
    }
    if (right === "resume") {
      return 1;
    }

    return left.localeCompare(right, undefined, {
      numeric: true
    });
  });
  const resumeState = saveStates.resume || null;

  return {
    id,
    title,
    system: systemId,
    romPath,
    filename,
    fileSize,
    favorite: Boolean(metadata?.favorite),
    lastPlayed: sessionStats?.lastPlayed || null,
    playCount: Number(sessionStats?.playCount || 0),
    coverPath: metadata?.coverPath || coverPath || "",
    screenshotPath: metadata?.screenshotPath || screenshotPath || "",
    description: metadata?.description || "",
    releaseYear: metadata?.releaseYear || "",
    genre: metadata?.genre || "",
    totalPlayTimeMs: Number(sessionStats?.totalPlayTimeMs || 0),
    availableStateSlots,
    stateSlotCount: availableStateSlots.length,
    lastStateSlot: sessionStats?.lastStateSlot || null,
    lastStateSavedAt: sessionStats?.lastStateSavedAt || null,
    resumeAvailable: Boolean(resumeState?.filePath),
    resumeUpdatedAt: resumeState?.savedAt || null
  };
}

export function createLibraryManager({
  paths,
  logger,
  settingsManager,
  metadataManager,
  sessionManager
}) {
  let cache = null;
  let scanPromise = null;

  function normalizeLibraryCache(data) {
    return {
      scannedAt: data?.scannedAt || null,
      games: Array.isArray(data?.games) ? data.games : []
    };
  }

  async function buildScanSources() {
    const settings = await settingsManager.loadSettings();
    return Object.fromEntries(
      SYSTEM_ORDER.map((systemId) => {
        const customPaths = settings.paths?.roms?.[systemId] || [];
        const defaultPath = paths.romSystemDirs[systemId];
        return [systemId, [defaultPath, ...customPaths].filter(Boolean)];
      })
    );
  }

  async function loadCache() {
    const data = normalizeLibraryCache(
      await readJson(paths.libraryCacheFile, {
        scannedAt: null,
        games: []
      })
    );
    cache = data;
    return structuredClone(data);
  }

  async function persistCache(data) {
    const normalized = normalizeLibraryCache(data);
    cache = normalized;
    await writeJson(paths.libraryCacheFile, normalized);
    return structuredClone(normalized);
  }

  async function scanLibrary() {
    if (scanPromise) {
      return scanPromise;
    }

    scanPromise = (async () => {
      const metadataDb = await metadataManager.getDatabase();
      const scanSources = await buildScanSources();
      const seenPaths = new Set();
      const games = [];

      for (const systemId of SYSTEM_ORDER) {
        const extensions = SYSTEMS[systemId].extensions;
        const sourcePaths = scanSources[systemId] || [];

        for (const sourcePath of sourcePaths) {
          await walkDirectory(sourcePath, async (filePath) => {
            const extension = path.extname(filePath).toLowerCase();
            if (!extensions.includes(extension)) {
              return;
            }

            const normalizedPath = normalizeAbsolutePath(filePath);
            if (seenPaths.has(normalizedPath)) {
              return;
            }

            seenPaths.add(normalizedPath);
            const stat = await fs.stat(filePath);
            const gameId = createGameId(systemId, filePath);
            const metadata = metadataDb.games?.[gameId] || {};
            const sessionStats = await sessionManager.getGameStats(gameId);
            const screenshots = await metadataManager.listScreenshotsForGame(gameId);

            games.push(
              buildLibraryGame({
                systemId,
                romPath: filePath,
                fileSize: stat.size,
                metadata,
                sessionStats,
                coverPath: metadata.coverPath,
                screenshotPath: metadata.screenshotPath || screenshots[0] || ""
              })
            );
          });
        }
      }

      const payload = {
        scannedAt: new Date().toISOString(),
        games: games.sort((left, right) => left.title.localeCompare(right.title))
      };

      await persistCache(payload);
      logger.info("Scanned ROM library.", {
        games: payload.games.length,
        scannedAt: payload.scannedAt
      });
      return structuredClone(payload);
    })();

    try {
      return await scanPromise;
    } finally {
      scanPromise = null;
    }
  }

  async function rescanLibrary() {
    return scanLibrary();
  }

  async function getLibrary() {
    const library = cache || (await loadCache());
    if (library.games.length === 0) {
      return scanLibrary();
    }
    return structuredClone(library);
  }

  async function getGamesBySystem(systemId) {
    const library = await getLibrary();
    return library.games.filter((game) => game.system === systemId);
  }

  async function searchGames(query) {
    const needle = String(query || "").trim().toLowerCase();
    const library = await getLibrary();
    if (!needle) {
      return library.games;
    }

    return library.games.filter((game) => {
      const haystack = `${game.title} ${game.filename} ${game.system} ${game.description}`.toLowerCase();
      return haystack.includes(needle);
    });
  }

  async function getRecentGames(limit = 12) {
    const library = await getLibrary();
    return [...library.games]
      .filter((game) => game.lastPlayed)
      .sort((left, right) => String(right.lastPlayed).localeCompare(String(left.lastPlayed)))
      .slice(0, limit);
  }

  async function getFavoriteGames(limit = 12) {
    const library = await getLibrary();
    return library.games.filter((game) => game.favorite).slice(0, limit);
  }

  return {
    scanLibrary,
    rescanLibrary,
    getLibrary,
    getGamesBySystem,
    searchGames,
    getRecentGames,
    getFavoriteGames
  };
}
