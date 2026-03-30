import path from "node:path";
import { ensureJsonFile, mergeDeep, readJson, writeJson } from "./json-store.js";

async function readDefaultSettings(paths) {
  const defaultSettingsPath = path.join(paths.appRoot, "config", "default-settings.json");
  return readJson(defaultSettingsPath, {
    general: {},
    display: {},
    audio: {},
    input: {},
    paths: {},
    systems: {}
  });
}

export function createSettingsManager({ paths, logger }) {
  let settingsCache = null;

  async function loadSettings() {
    const defaults = await readDefaultSettings(paths);
    await ensureJsonFile(paths.settingsFile, defaults);
    const current = await readJson(paths.settingsFile, defaults);
    const merged = mergeDeep(defaults, current);

    settingsCache = merged;
    return structuredClone(merged);
  }

  async function saveSettings(nextSettingsPatch) {
    const current = settingsCache || (await loadSettings());
    const nextSettings = mergeDeep(current, nextSettingsPatch || {});
    await writeJson(paths.settingsFile, nextSettings);
    settingsCache = nextSettings;
    logger.info("Saved settings.", {
      preset: nextSettings.general?.performancePreset,
      fullscreenOnLaunch: nextSettings.general?.fullscreenOnLaunch
    });
    return structuredClone(nextSettings);
  }

  async function resetSettings() {
    const defaults = await readDefaultSettings(paths);
    await writeJson(paths.settingsFile, defaults);
    settingsCache = defaults;
    logger.info("Reset settings to defaults.");
    return structuredClone(defaults);
  }

  async function exportSettings(targetPath) {
    const current = settingsCache || (await loadSettings());
    const exportPath =
      targetPath || path.join(paths.configDir, `nexus-retro-settings-${Date.now()}.json`);
    await writeJson(exportPath, current);
    logger.info("Exported settings.", { exportPath });
    return {
      path: exportPath
    };
  }

  async function importSettings(sourcePath) {
    const defaults = await readDefaultSettings(paths);
    const imported = await readJson(sourcePath, defaults);
    const merged = mergeDeep(defaults, imported);
    await writeJson(paths.settingsFile, merged);
    settingsCache = merged;
    logger.info("Imported settings.", { sourcePath });
    return structuredClone(merged);
  }

  return {
    loadSettings,
    saveSettings,
    resetSettings,
    exportSettings,
    importSettings
  };
}
