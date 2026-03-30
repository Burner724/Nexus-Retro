/**
 * runtime-paths centralizes the writable Nexus Retro filesystem layout.
 * It creates stable project/runtime folders and seeds JSON files when they are missing.
 */
import path from "node:path";
import fs from "fs-extra";
import { createSystemMap } from "../../src/systems/systems.js";

const jsonSeeds = {
  settingsFile: {
    source: path.join("config", "default-settings.json"),
    target: path.join("config", "settings.json"),
    fallbackValue: {
      general: {},
      display: {},
      audio: {},
      input: {},
      paths: {},
      systems: {}
    }
  },
  metadataFile: {
    source: path.join("config", "metadata.json"),
    target: path.join("config", "metadata.json"),
    fallbackValue: {
      games: {}
    }
  },
  sessionFile: {
    source: path.join("config", "sessions.json"),
    target: path.join("config", "sessions.json"),
    fallbackValue: {
      activeSession: null,
      games: {}
    }
  },
  inputMappingFile: {
    source: path.join("config", "input-mappings.json"),
    target: path.join("config", "input-mappings.json"),
    fallbackValue: {
      globalHotkeys: {},
      systems: {}
    }
  },
  libraryCacheFile: {
    source: path.join("cache", "library-cache.json"),
    target: path.join("cache", "library-cache.json"),
    fallbackValue: {
      scannedAt: null,
      games: []
    }
  },
  coreVersionsFile: {
    source: path.join("cores", "versions.json"),
    target: path.join("cores", "versions.json"),
    fallbackValue: {
      updatedAt: null,
      versions: {}
    }
  }
};

async function copySeedIfMissing(sourcePath, targetPath, fallbackValue) {
  await fs.ensureDir(path.dirname(targetPath));
  if (await fs.pathExists(targetPath)) {
    return;
  }

  if (await fs.pathExists(sourcePath)) {
    await fs.copy(sourcePath, targetPath);
    return;
  }

  await fs.writeJson(targetPath, fallbackValue, { spaces: 2 });
}

export function createRuntimePaths({ app, projectRoot }) {
  const writableRoot = app.isPackaged
    ? path.join(app.getPath("userData"), "runtime")
    : projectRoot;

  const paths = {
    appRoot: projectRoot,
    writableRoot,
    configDir: path.join(writableRoot, "config"),
    cacheDir: path.join(writableRoot, "cache"),
    logsDir: path.join(writableRoot, "logs"),
    coresRoot: path.join(writableRoot, "cores"),
    biosRoot: path.join(writableRoot, "bios"),
    romsRoot: path.join(writableRoot, "roms"),
    savesRoot: path.join(writableRoot, "saves"),
    statesRoot: path.join(writableRoot, "states"),
    screenshotsRoot: path.join(writableRoot, "screenshots"),
    screenshotGameRoot: path.join(writableRoot, "screenshots", "by-game"),
    assetsRoot: path.join(writableRoot, "assets"),
    coversRoot: path.join(writableRoot, "assets", "covers"),
    brandAssetsRoot: path.join(projectRoot, "assets", "branding")
  };

  paths.romSystemDirs = createSystemMap((systemId) => path.join(paths.romsRoot, systemId));
  paths.coreSystemDirs = createSystemMap((systemId) => path.join(paths.coresRoot, systemId));

  paths.settingsFile = path.join(paths.configDir, "settings.json");
  paths.metadataFile = path.join(paths.configDir, "metadata.json");
  paths.sessionFile = path.join(paths.configDir, "sessions.json");
  paths.inputMappingFile = path.join(paths.configDir, "input-mappings.json");
  paths.libraryCacheFile = path.join(paths.cacheDir, "library-cache.json");
  paths.coreVersionsFile = path.join(paths.coresRoot, "versions.json");

  return paths;
}

export async function ensureRuntimePaths(paths) {
  const folderPaths = [
    paths.configDir,
    paths.cacheDir,
    paths.logsDir,
    paths.coresRoot,
    paths.biosRoot,
    paths.romsRoot,
    paths.savesRoot,
    paths.statesRoot,
    paths.screenshotsRoot,
    paths.screenshotGameRoot,
    paths.assetsRoot,
    paths.coversRoot,
    ...Object.values(paths.romSystemDirs),
    ...Object.values(paths.coreSystemDirs)
  ];

  for (const folderPath of folderPaths) {
    await fs.ensureDir(folderPath);
  }

  for (const seed of Object.values(jsonSeeds)) {
    const sourcePath = path.join(paths.appRoot, seed.source);
    const targetPath = path.join(paths.writableRoot, seed.target);
    await copySeedIfMissing(sourcePath, targetPath, seed.fallbackValue);
  }
}
