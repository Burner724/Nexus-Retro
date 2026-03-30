import path from "node:path";
import fs from "fs-extra";
import { readJson, writeJson } from "./json-store.js";

const EMPTY_DB = {
  games: {}
};

function sanitizeGameMetadata(gameId, patch) {
  return {
    id: gameId,
    title: patch.title || "",
    description: patch.description || "",
    releaseYear: patch.releaseYear || "",
    genre: patch.genre || "",
    favorite: Boolean(patch.favorite),
    coverPath: patch.coverPath || "",
    screenshotPath: patch.screenshotPath || "",
    lastEditedAt: new Date().toISOString()
  };
}

export function createMetadataManager({ paths, logger }) {
  let metadataCache = null;

  function normalizeMetadata(data) {
    return {
      games: data?.games && typeof data.games === "object" ? data.games : {}
    };
  }

  async function loadDatabase() {
    const data = normalizeMetadata(await readJson(paths.metadataFile, EMPTY_DB));
    metadataCache = data;
    return structuredClone(data);
  }

  async function persist(data) {
    const normalized = normalizeMetadata(data);
    metadataCache = normalized;
    await writeJson(paths.metadataFile, normalized);
    return structuredClone(normalized);
  }

  async function getDatabase() {
    return metadataCache || loadDatabase();
  }

  async function getGameMetadata(gameId) {
    const data = metadataCache || (await loadDatabase());
    return structuredClone(data.games[gameId] || {});
  }

  async function saveGameMetadata(gameId, patch) {
    const data = metadataCache || (await loadDatabase());
    const current = data.games[gameId] || {};
    data.games[gameId] = sanitizeGameMetadata(gameId, {
      ...current,
      ...(patch || {})
    });
    logger.info("Saved game metadata.", { gameId });
    await persist(data);
    return structuredClone(data.games[gameId]);
  }

  async function importCoverArt(gameId, filePath) {
    const extension = path.extname(filePath || "") || ".png";
    const destinationPath = path.join(paths.coversRoot, `${gameId}${extension.toLowerCase()}`);
    await fs.ensureDir(path.dirname(destinationPath));
    await fs.copy(filePath, destinationPath, { overwrite: true });
    await saveGameMetadata(gameId, {
      coverPath: destinationPath
    });
    logger.info("Imported cover art.", { gameId, destinationPath });
    return {
      path: destinationPath
    };
  }

  async function importScreenshot(gameId, filePath) {
    const extension = path.extname(filePath || "") || ".png";
    const destinationDir = path.join(paths.screenshotGameRoot, gameId);
    const destinationPath = path.join(
      destinationDir,
      `manual-${Date.now()}${extension.toLowerCase()}`
    );

    await fs.ensureDir(destinationDir);
    await fs.copy(filePath, destinationPath, { overwrite: true });
    await saveGameMetadata(gameId, {
      screenshotPath: destinationPath
    });
    logger.info("Imported screenshot.", { gameId, destinationPath });
    return {
      path: destinationPath
    };
  }

  async function listScreenshotsForGame(gameId) {
    const directoryPath = path.join(paths.screenshotGameRoot, gameId);
    if (!(await fs.pathExists(directoryPath))) {
      return [];
    }

    const entries = await fs.readdir(directoryPath);
    return entries
      .map((entry) => path.join(directoryPath, entry))
      .sort((left, right) => right.localeCompare(left));
  }

  async function exportMetadata(targetPath) {
    const data = metadataCache || (await loadDatabase());
    const exportPath =
      targetPath || path.join(paths.configDir, `nexus-retro-metadata-${Date.now()}.json`);
    await writeJson(exportPath, data);
    logger.info("Exported metadata.", { exportPath });
    return {
      path: exportPath
    };
  }

  async function importMetadata(sourcePath) {
    const imported = await readJson(sourcePath, EMPTY_DB);
    const data = {
      games: {
        ...(metadataCache?.games || {}),
        ...(imported.games || {})
      }
    };
    logger.info("Imported metadata.", { sourcePath });
    await persist(data);
    return structuredClone(data);
  }

  return {
    getDatabase,
    getGameMetadata,
    saveGameMetadata,
    importCoverArt,
    importScreenshot,
    listScreenshotsForGame,
    exportMetadata,
    importMetadata
  };
}
