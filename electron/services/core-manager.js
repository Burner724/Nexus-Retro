import crypto from "node:crypto";
import path from "node:path";
import fs from "fs-extra";
import { spawn } from "node:child_process";
import { SYSTEM_ORDER, SYSTEMS } from "../../src/systems/systems.js";
import { readJson, writeJson } from "./json-store.js";

const OFFICIAL_BUILD_ROOTS = {
  win32: "https://buildbot.libretro.com/nightly/windows/x86_64/latest",
  linux: "https://buildbot.libretro.com/nightly/linux/x86_64/latest"
};

function getPlatformSpec() {
  if (process.platform === "win32") {
    return {
      binaryExtension: ".dll",
      archiveExtension: ".dll.zip",
      buildRoot: OFFICIAL_BUILD_ROOTS.win32
    };
  }

  if (process.platform === "linux") {
    return {
      binaryExtension: ".so",
      archiveExtension: ".so.zip",
      buildRoot: OFFICIAL_BUILD_ROOTS.linux
    };
  }

  throw new Error("Nexus Retro currently supports automated core installs on Windows and Linux.");
}

function emitProgress(emit, payload) {
  if (typeof emit === "function") {
    emit(payload);
  }
}

async function computeSha256(filePath) {
  const hash = crypto.createHash("sha256");
  const stream = fs.createReadStream(filePath);

  for await (const chunk of stream) {
    hash.update(chunk);
  }

  return hash.digest("hex");
}

async function fetchChecksumIfAvailable(url) {
  const checksumUrl = `${url}.sha256`;
  try {
    const response = await fetch(checksumUrl);
    if (!response.ok) {
      return null;
    }

    const content = await response.text();
    const match = content.match(/[a-f0-9]{64}/i);
    return match ? match[0].toLowerCase() : null;
  } catch {
    return null;
  }
}

async function downloadFile(url, destinationPath, onProgress) {
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Download failed with status ${response.status} for ${url}`);
  }

  await fs.ensureDir(path.dirname(destinationPath));
  const file = fs.createWriteStream(destinationPath);
  const totalBytes = Number(response.headers.get("content-length") || 0);
  const lastModified = response.headers.get("last-modified") || null;
  let downloadedBytes = 0;

  for await (const chunk of response.body) {
    downloadedBytes += chunk.length;
    file.write(chunk);
    onProgress?.({
      totalBytes,
      downloadedBytes
    });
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

  return {
    totalBytes,
    lastModified
  };
}

async function runExtractor(command, args, workingDirectory) {
  await new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: workingDirectory,
      shell: false,
      windowsHide: true
    });

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(stderr || `${command} exited with code ${code}.`));
    });
  });
}

async function extractArchive(archivePath, destinationPath) {
  await fs.ensureDir(destinationPath);
  if (process.platform === "win32") {
    await runExtractor(
      "powershell.exe",
      [
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        `Expand-Archive -LiteralPath '${archivePath}' -DestinationPath '${destinationPath}' -Force`
      ],
      path.dirname(archivePath)
    );
    return;
  }

  try {
    await runExtractor(
      "python3",
      [
        "-c",
        "import zipfile, sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])",
        archivePath,
        destinationPath
      ],
      path.dirname(archivePath)
    );
  } catch {
    await runExtractor(
      "python",
      [
        "-c",
        "import zipfile, sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])",
        archivePath,
        destinationPath
      ],
      path.dirname(archivePath)
    );
  }
}

export function createCoreManager({ paths, logger, emitProgress: progressEmitter }) {
  let versionsCache = null;

  function normalizeVersions(data) {
    return {
      updatedAt: data?.updatedAt || null,
      versions: data?.versions && typeof data.versions === "object" ? data.versions : {}
    };
  }

  async function loadVersions() {
    const versions = normalizeVersions(
      await readJson(paths.coreVersionsFile, {
        updatedAt: null,
        versions: {}
      })
    );
    versionsCache = versions;
    return structuredClone(versions);
  }

  async function saveVersions(nextVersions) {
    const normalized = normalizeVersions(nextVersions);
    versionsCache = normalized;
    await writeJson(paths.coreVersionsFile, normalized);
    return structuredClone(normalized);
  }

  function buildCorePaths(systemId) {
    const platformSpec = getPlatformSpec();
    const definition = SYSTEMS[systemId];
    const binaryName = `${definition.coreName}${platformSpec.binaryExtension}`;
    const archiveName = `${definition.coreName}${platformSpec.archiveExtension}`;
    return {
      binaryName,
      archiveName,
      binaryPath: path.join(paths.coreSystemDirs[systemId], binaryName),
      archiveUrl: `${platformSpec.buildRoot}/${archiveName}`
    };
  }

  async function checkCoreInstalled(systemId) {
    const { binaryPath } = buildCorePaths(systemId);
    return fs.pathExists(binaryPath);
  }

  async function verifyCore(systemId) {
    const { binaryPath } = buildCorePaths(systemId);
    if (!(await fs.pathExists(binaryPath))) {
      return {
        system: systemId,
        installed: false,
        valid: false,
        reason: "Core binary is missing."
      };
    }

    const stats = await fs.stat(binaryPath);
    const valid = stats.size > 32 * 1024;
    return {
      system: systemId,
      installed: true,
      valid,
      reason: valid ? "Core binary looks valid." : "Core binary is too small to trust."
    };
  }

  async function getCorePath(systemId) {
    const { binaryPath } = buildCorePaths(systemId);
    return (await fs.pathExists(binaryPath)) ? binaryPath : null;
  }

  async function getInstalledCoreVersion(systemId) {
    const versions = versionsCache || (await loadVersions());
    return versions.versions?.[systemId]?.version || null;
  }

  async function installCore(systemId, { force = false } = {}) {
    if (!SYSTEMS[systemId]) {
      throw new Error(`Unknown system "${systemId}".`);
    }

    if (!force && (await checkCoreInstalled(systemId))) {
      return {
        system: systemId,
        alreadyInstalled: true,
        path: await getCorePath(systemId),
        version: await getInstalledCoreVersion(systemId)
      };
    }

    const { binaryName, binaryPath, archiveUrl } = buildCorePaths(systemId);
    const archivePath = path.join(paths.cacheDir, `${systemId}-core.zip`);
    const extractionPath = path.join(paths.cacheDir, `${systemId}-core-extract`);

    emitProgress(progressEmitter, {
      system: systemId,
      stage: "download-start",
      percent: 0,
      message: `Downloading ${binaryName} from the official Libretro buildbot.`
    });

    let lastDownloadError = null;
    let downloadMeta = null;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        downloadMeta = await downloadFile(archiveUrl, archivePath, ({ totalBytes, downloadedBytes }) => {
          emitProgress(progressEmitter, {
            system: systemId,
            stage: "download-progress",
            percent: totalBytes > 0 ? Math.round((downloadedBytes / totalBytes) * 100) : null,
            message: `Downloading ${binaryName} (${downloadedBytes}/${totalBytes || "?"} bytes).`
          });
        });
        lastDownloadError = null;
        break;
      } catch (error) {
        lastDownloadError = error;
      }
    }

    if (lastDownloadError) {
      throw lastDownloadError;
    }

    const checksum = await fetchChecksumIfAvailable(archiveUrl);
    if (checksum) {
      const archiveHash = await computeSha256(archivePath);
      if (archiveHash !== checksum) {
        throw new Error(`Checksum verification failed for ${systemId}.`);
      }
    }

    emitProgress(progressEmitter, {
      system: systemId,
      stage: "extract",
      percent: 70,
      message: `Extracting ${binaryName}.`
    });

    await fs.remove(extractionPath);
    await extractArchive(archivePath, extractionPath);

    const extractedBinaryPath = path.join(extractionPath, binaryName);
    if (!(await fs.pathExists(extractedBinaryPath))) {
      throw new Error(`The extracted archive did not contain ${binaryName}.`);
    }

    await fs.ensureDir(path.dirname(binaryPath));
    await fs.copy(extractedBinaryPath, binaryPath, { overwrite: true });

    const versions = versionsCache || (await loadVersions());
    versions.updatedAt = new Date().toISOString();
    versions.versions[systemId] = {
      system: systemId,
      coreName: SYSTEMS[systemId].coreName,
      version: downloadMeta?.lastModified || versions.updatedAt,
      installedAt: new Date().toISOString(),
      sourceUrl: archiveUrl,
      binaryPath
    };

    await saveVersions(versions);
    logger.info("Installed emulator core.", {
      system: systemId,
      binaryPath,
      sourceUrl: archiveUrl
    });

    emitProgress(progressEmitter, {
      system: systemId,
      stage: "done",
      percent: 100,
      message: `${SYSTEMS[systemId].label} core is ready.`
    });

    return {
      system: systemId,
      path: binaryPath,
      version: versions.versions[systemId].version,
      sourceUrl: archiveUrl
    };
  }

  async function updateCore(systemId) {
    return installCore(systemId, {
      force: true
    });
  }

  async function installAllCores() {
    const results = [];
    for (const systemId of SYSTEM_ORDER) {
      results.push(await installCore(systemId));
    }
    return results;
  }

  async function updateAllCores() {
    const results = [];
    for (const systemId of SYSTEM_ORDER) {
      results.push(await updateCore(systemId));
    }
    return results;
  }

  async function getOverview() {
    const versions = versionsCache || (await loadVersions());
    return Object.fromEntries(
      SYSTEM_ORDER.map((systemId) => [
        systemId,
        {
          installed: Boolean(versions.versions?.[systemId]),
          version: versions.versions?.[systemId]?.version || null,
          coreName: SYSTEMS[systemId].coreName,
          path: versions.versions?.[systemId]?.binaryPath || null
        }
      ])
    );
  }

  return {
    installAllCores,
    installCore,
    updateCore,
    updateAllCores,
    checkCoreInstalled,
    verifyCore,
    getCorePath,
    getInstalledCoreVersion,
    getOverview
  };
}
