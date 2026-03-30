import os from "node:os";
import path from "node:path";
import fs from "fs-extra";
import { spawn } from "node:child_process";
import { ensureRuntimePaths, createRuntimePaths } from "../electron/services/runtime-paths.js";
import { createLogger } from "../electron/services/logger.js";
import { createSettingsManager } from "../electron/services/settings.js";
import { createCoreManager } from "../electron/services/core-manager.js";
import { createMetadataManager } from "../electron/services/metadata-manager.js";
import { createSessionManager } from "../electron/services/session-manager.js";
import { createLibraryManager } from "../electron/services/library-manager.js";

const projectRoot = process.cwd();

function resolveUserDataDirectory() {
  const appFolderName = "nexus-retro";

  if (process.platform === "win32") {
    const appDataRoot = process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
    return path.join(appDataRoot, appFolderName);
  }

  if (process.platform === "linux") {
    const configRoot = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
    return path.join(configRoot, appFolderName);
  }

  throw new Error("Nexus Retro legal library install currently supports Windows and Linux only.");
}

function createRuntimeApp() {
  if (process.argv.includes("--workspace")) {
    return {
      isPackaged: false
    };
  }

  return {
    isPackaged: true,
    getPath(name) {
      if (name !== "userData") {
        throw new Error(`Unsupported Electron path lookup: ${name}`);
      }

      return resolveUserDataDirectory();
    }
  };
}

const paths = createRuntimePaths({
  app: createRuntimeApp(),
  projectRoot
});

const logger = createLogger({
  filePath: path.join(paths.logsDir, "legal-library-install.log")
});

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd || projectRoot,
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({
          stdout,
          stderr
        });
        return;
      }

      reject(new Error(stderr || `${command} exited with code ${code}.`));
    });
  });
}

async function cloneRepository(repositoryUrl, destinationPath) {
  await fs.remove(destinationPath);
  await run("git", ["clone", "--depth", "1", repositoryUrl, destinationPath]);
}

async function downloadFile(url, destinationPath) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Helix-Retro-Legal-Library-Installer"
    }
  });

  if (!response.ok) {
    throw new Error(`Download failed (${response.status}) for ${url}`);
  }

  await fs.ensureDir(path.dirname(destinationPath));
  const file = fs.createWriteStream(destinationPath);

  for await (const chunk of response.body) {
    file.write(chunk);
  }

  await new Promise((resolve, reject) => {
    file.end((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

async function fetchLatestRelease(owner, repository) {
  const response = await fetch(`https://api.github.com/repos/${owner}/${repository}/releases/latest`, {
    headers: {
      "User-Agent": "Helix-Retro-Legal-Library-Installer",
      Accept: "application/vnd.github+json"
    }
  });

  if (!response.ok) {
    throw new Error(`GitHub release lookup failed (${response.status}) for ${owner}/${repository}`);
  }

  return response.json();
}

function pickReleaseAsset(release, allowedExtensions, preferredFragments = []) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const matchingAssets = assets.filter((asset) => {
    const name = String(asset?.name || "").toLowerCase();
    return allowedExtensions.some((extension) => name.endsWith(extension));
  });

  for (const fragment of preferredFragments) {
    const preferred = matchingAssets.find((asset) =>
      String(asset?.name || "")
        .toLowerCase()
        .includes(fragment.toLowerCase())
    );
    if (preferred) {
      return preferred;
    }
  }

  return matchingAssets[0] || null;
}

async function copyFilesByExtension(sourceRoot, destinationRoot, allowedExtensions) {
  const copied = [];

  async function walk(currentPath) {
    const entries = await fs.readdir(currentPath, { withFileTypes: true });
    for (const entry of entries) {
      const nextPath = path.join(currentPath, entry.name);
      if (entry.isDirectory()) {
        await walk(nextPath);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const extension = path.extname(entry.name).toLowerCase();
      if (!allowedExtensions.includes(extension)) {
        continue;
      }

      const destinationPath = path.join(destinationRoot, entry.name);
      await fs.ensureDir(path.dirname(destinationPath));
      await fs.copy(nextPath, destinationPath, { overwrite: true });
      copied.push(destinationPath);
    }
  }

  await walk(sourceRoot);
  return copied.sort((left, right) => left.localeCompare(right));
}

async function importFromRepository({
  repositoryUrl,
  checkoutRoot,
  destinationRoot,
  allowedExtensions
}) {
  await cloneRepository(repositoryUrl, checkoutRoot);
  return copyFilesByExtension(checkoutRoot, destinationRoot, allowedExtensions);
}

async function importFromLatestRelease({
  owner,
  repository,
  destinationRoot,
  allowedExtensions,
  preferredFragments = []
}) {
  const release = await fetchLatestRelease(owner, repository);
  const asset = pickReleaseAsset(release, allowedExtensions, preferredFragments);

  if (!asset?.browser_download_url || !asset?.name) {
    throw new Error(`Unable to locate a supported ROM asset for ${owner}/${repository}.`);
  }

  const destinationPath = path.join(destinationRoot, asset.name);
  await downloadFile(asset.browser_download_url, destinationPath);
  return [destinationPath];
}

async function installCores(coreManager) {
  logger.info("Installing official Libretro cores.");
  return coreManager.installAllCores();
}

async function importGbaLibrary(importRoot) {
  const checkoutRoot = path.join(importRoot, "gba-games");
  const destinationRoot = path.join(paths.romSystemDirs.gba, "legal-github", "retrobrews-gba");
  await cloneRepository("https://github.com/retrobrews/gba-games.git", checkoutRoot);
  const copied = await copyFilesByExtension(checkoutRoot, destinationRoot, [".gba"]);
  logger.info("Imported legal GBA library.", {
    count: copied.length
  });
  return copied;
}

async function importSnesLibrary(importRoot) {
  const checkoutRoot = path.join(importRoot, "snes-games");
  const destinationRoot = path.join(paths.romSystemDirs.snes, "legal-github", "retrobrews-snes");
  await cloneRepository("https://github.com/retrobrews/snes-games.git", checkoutRoot);
  const copied = await copyFilesByExtension(checkoutRoot, destinationRoot, [".sfc", ".smc"]);
  logger.info("Imported legal SNES library.", {
    count: copied.length
  });
  return copied;
}

async function importGbcLibrary(importRoot) {
  const installed = [];

  installed.push(
    ...(
      await importFromRepository({
        repositoryUrl: "https://github.com/Sanqui/2048-gb.git",
        checkoutRoot: path.join(importRoot, "2048-gb"),
        destinationRoot: path.join(paths.romSystemDirs.gbc, "legal-github", "2048-gb"),
        allowedExtensions: [".gb", ".gbc"]
      })
    )
  );

  installed.push(
    ...(
      await importFromLatestRelease({
        owner: "AntonioND",
        repository: "ucity",
        destinationRoot: path.join(paths.romSystemDirs.gbc, "legal-github", "ucity"),
        allowedExtensions: [".gb", ".gbc"],
        preferredFragments: ["gbc", "color"]
      })
    )
  );

  logger.info("Imported legal GBC library.", {
    count: installed.length
  });
  return installed;
}

async function importN64Library(importRoot) {
  const installed = [];

  installed.push(
    ...(
      await importFromLatestRelease({
        owner: "n64brew",
        repository: "N64brew-GameJam2024",
        destinationRoot: path.join(paths.romSystemDirs.n64, "legal-github", "gamejam-2024"),
        allowedExtensions: [".z64", ".n64", ".v64"],
        preferredFragments: ["gamejam", "jam", "rom"]
      })
    )
  );

  try {
    installed.push(
      ...(
        await importFromLatestRelease({
          owner: "JumpiX64",
          repository: "Pong64",
          destinationRoot: path.join(paths.romSystemDirs.n64, "legal-github", "pong64"),
          allowedExtensions: [".z64", ".n64", ".v64"],
          preferredFragments: ["pong", "release"]
        })
      )
    );
  } catch (error) {
    logger.warn("Optional N64 library source failed.", {
      source: "JumpiX64/Pong64",
      message: error.message
    });
  }

  if (installed.length === 0) {
    installed.push(
      ...(
        await importFromRepository({
          repositoryUrl: "https://github.com/JumpiX64/Pong64.git",
          checkoutRoot: path.join(importRoot, "pong64"),
          destinationRoot: path.join(paths.romSystemDirs.n64, "legal-github", "pong64"),
          allowedExtensions: [".z64", ".n64", ".v64"]
        })
      )
    );
  }

  logger.info("Imported legal N64 library.", {
    count: installed.length
  });
  return installed;
}

async function attemptStep(step, work) {
  try {
    const value = await work();
    return {
      step,
      ok: true,
      value
    };
  } catch (error) {
    logger.error("Install step failed.", {
      step,
      message: error.message
    });
    return {
      step,
      ok: false,
      error: error.message
    };
  }
}

async function main() {
  await ensureRuntimePaths(paths);
  logger.info("Starting legal library installation.", {
    writableRoot: paths.writableRoot,
    mode: process.argv.includes("--workspace") ? "workspace" : "local-app"
  });

  const settingsManager = createSettingsManager({
    paths,
    logger: logger.child("settings")
  });
  const metadataManager = createMetadataManager({
    paths,
    logger: logger.child("metadata")
  });
  const sessionManager = createSessionManager({
    paths,
    logger: logger.child("sessions")
  });
  const libraryManager = createLibraryManager({
    paths,
    logger: logger.child("library"),
    settingsManager,
    metadataManager,
    sessionManager
  });
  const coreManager = createCoreManager({
    paths,
    logger: logger.child("cores")
  });

  const importRoot = path.join(paths.cacheDir, "legal-github-imports");
  await fs.ensureDir(importRoot);

  const coreStep = await attemptStep("cores", () => installCores(coreManager));
  const gbaStep = await attemptStep("gba", () => importGbaLibrary(importRoot));
  const snesStep = await attemptStep("snes", () => importSnesLibrary(importRoot));
  const gbcStep = await attemptStep("gbc", () => importGbcLibrary(importRoot));
  const n64Step = await attemptStep("n64", () => importN64Library(importRoot));

  const library = await libraryManager.rescanLibrary();
  const stepResults = [coreStep, gbcStep, gbaStep, snesStep, n64Step];
  const summary = {
    writableRoot: paths.writableRoot,
    cores: (coreStep.value || []).map((entry) => ({
      system: entry.system,
      version: entry.version || null,
      path: entry.path || null,
      alreadyInstalled: Boolean(entry.alreadyInstalled)
    })),
    roms: {
      gba: (gbaStep.value || []).length,
      snes: (snesStep.value || []).length,
      gbc: (gbcStep.value || []).length,
      n64: (n64Step.value || []).length
    },
    totalLibraryGames: library.games.length,
    stepResults: stepResults.map((entry) => ({
      step: entry.step,
      ok: entry.ok,
      error: entry.error || null,
      itemCount: Array.isArray(entry.value) ? entry.value.length : null
    }))
  };

  console.log(JSON.stringify(summary, null, 2));

  if (stepResults.some((entry) => !entry.ok)) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  logger.error("Legal library install failed.", {
    message: error.message
  });
  console.error(error);
  process.exitCode = 1;
});
