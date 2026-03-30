import fs from "fs-extra";
import path from "node:path";
import { SYSTEM_ORDER, SYSTEMS } from "../../src/systems/systems.js";

function normalizeBiosStatus(requirement, installedCount) {
  if (requirement === "not_required") {
    return "not required";
  }

  if (installedCount > 0) {
    return "installed";
  }

  if (requirement === "recommended") {
    return "missing";
  }

  return "optional";
}

export function createBiosManager({ paths, logger, settingsManager }) {
  let biosCache = null;

  function getExpectedFilenameMap() {
    return new Map(
      SYSTEM_ORDER.flatMap((systemId) =>
        (SYSTEMS[systemId].bios.files || []).map((filename) => [filename.toLowerCase(), filename])
      )
    );
  }

  async function resolveBiosDirectory() {
    const settings = await settingsManager.loadSettings();
    return settings.paths?.biosDirectory || paths.biosRoot;
  }

  async function scanBIOS() {
    const biosDirectory = await resolveBiosDirectory();
    const discoveredFiles = new Set();

    if (await fs.pathExists(biosDirectory)) {
      const entries = await fs.readdir(biosDirectory);
      for (const entry of entries) {
        discoveredFiles.add(entry.toLowerCase());
      }
    }

    const status = Object.fromEntries(
      SYSTEM_ORDER.map((systemId) => {
        const biosDefinition = SYSTEMS[systemId].bios;
        const installedFiles = biosDefinition.files.filter((filename) =>
          discoveredFiles.has(filename.toLowerCase())
        );

        return [
          systemId,
          {
            system: systemId,
            directory: biosDirectory,
            requirement: biosDefinition.requirement,
            expectedFiles: [...biosDefinition.files],
            installedFiles,
            missingFiles: biosDefinition.files.filter(
              (filename) => !installedFiles.includes(filename)
            ),
            status: normalizeBiosStatus(biosDefinition.requirement, installedFiles.length),
            notes: biosDefinition.notes
          }
        ];
      })
    );

    biosCache = status;
    logger.info("Scanned BIOS directory.", {
      biosDirectory,
      installedSystems: Object.values(status).filter((entry) => entry.status === "installed").length
    });
    return structuredClone(status);
  }

  async function checkBIOSForSystem(systemId) {
    const status = biosCache || (await scanBIOS());
    return structuredClone(status[systemId] || null);
  }

  async function getBIOSStatus() {
    return biosCache || scanBIOS();
  }

  async function setBIOSDirectory(directoryPath) {
    const resolvedPath = path.resolve(String(directoryPath || ""));
    await settingsManager.saveSettings({
      paths: {
        biosDirectory: resolvedPath
      }
    });
    logger.info("Updated BIOS directory.", { resolvedPath });
    return scanBIOS();
  }

  async function importBIOSFiles(filePaths) {
    const biosDirectory = await resolveBiosDirectory();
    const selections = Array.isArray(filePaths)
      ? filePaths.filter(Boolean)
      : [filePaths].filter(Boolean);
    const expectedFiles = getExpectedFilenameMap();
    const imported = [];
    const ignored = [];

    await fs.ensureDir(biosDirectory);

    for (const sourcePath of selections) {
      const filename = path.basename(sourcePath || "");
      const canonicalFilename = expectedFiles.get(filename.toLowerCase());

      if (!canonicalFilename) {
        ignored.push({
          sourcePath,
          filename,
          reason: "Filename does not match a known BIOS file."
        });
        continue;
      }

      const destinationPath = path.join(biosDirectory, canonicalFilename);
      await fs.copy(sourcePath, destinationPath, { overwrite: true });
      imported.push({
        sourcePath,
        filename: canonicalFilename,
        destinationPath
      });
    }

    const status = await scanBIOS();
    logger.info("Imported BIOS files.", {
      biosDirectory,
      imported: imported.length,
      ignored: ignored.length
    });

    return {
      directory: biosDirectory,
      imported,
      ignored,
      status
    };
  }

  return {
    scanBIOS,
    checkBIOSForSystem,
    getBIOSStatus,
    setBIOSDirectory,
    importBIOSFiles
  };
}
