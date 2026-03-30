/**
 * electron/main.js is the desktop process entrypoint for Nexus Retro.
 * It boots services, creates the window, exposes IPC handlers, and manages lifecycle events.
 */
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { createRuntimePaths, ensureRuntimePaths } from "./services/runtime-paths.js";
import { createLogger } from "./services/logger.js";
import { createSettingsManager } from "./services/settings.js";
import { createCoreManager } from "./services/core-manager.js";
import { createBiosManager } from "./services/bios-manager.js";
import { createMetadataManager } from "./services/metadata-manager.js";
import { createSessionManager } from "./services/session-manager.js";
import { createLibraryManager } from "./services/library-manager.js";
import { createInputManager } from "./services/input-manager.js";
import { createEmulationManager } from "./services/emulation-manager.js";
import { SYSTEM_ORDER, SYSTEMS } from "../src/systems/systems.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const devRendererUrl = process.env.HELIX_RENDERER_URL || "";
const supportedRomExtensions = new Set(
  Object.values(SYSTEMS).flatMap((system) => system.extensions.map((extension) => extension.toLowerCase()))
);

app.setName("Nexus Retro");
if (process.platform === "win32") {
  app.setAppUserModelId("com.nexusretro.desktop");
}
app.disableHardwareAcceleration();

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
}

let mainWindow = null;
let services = null;
let pendingLaunchPath = null;

function emit(channel, payload) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send(channel, payload);
}

function isSupportedRomPath(filePath) {
  if (!filePath) {
    return false;
  }

  return supportedRomExtensions.has(path.extname(String(filePath)).toLowerCase());
}

function resolveLaunchPathFromArgv(argv = []) {
  return [...argv]
    .reverse()
    .find((value) => isSupportedRomPath(value));
}

function queueLaunchPath(filePath) {
  if (!isSupportedRomPath(filePath)) {
    return false;
  }

  const launchPath = path.resolve(String(filePath));
  pendingLaunchPath = launchPath;

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }

    mainWindow.show();
    mainWindow.focus();

    if (!mainWindow.webContents.isLoadingMainFrame()) {
      emit("retro:launch-request", {
        path: launchPath
      });
      pendingLaunchPath = null;
    }
  }

  services?.logger.info("Queued ROM launch request.", {
    launchPath
  });

  return true;
}

function resolveRendererEntry() {
  return path.join(projectRoot, "dist", "renderer", "index.html");
}

function resolveWindowIcon() {
  return path.join(projectRoot, "launcher", "assets", "helix-brand.png");
}

async function loadRendererWindow(target) {
  if (devRendererUrl) {
    await target.loadURL(devRendererUrl);
    return;
  }

  await target.loadFile(resolveRendererEntry());
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1560,
    height: 960,
    minWidth: 1180,
    minHeight: 760,
    autoHideMenuBar: true,
    title: "Nexus Retro",
    backgroundColor: "#070912",
    icon: resolveWindowIcon(),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.on("did-finish-load", () => {
    emit("retro:status", {
      kind: "ready",
      message: "Nexus Retro renderer loaded."
    });
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  await loadRendererWindow(mainWindow);
}

function createSystemCards(libraryGames, coreStatus, biosStatus) {
  return SYSTEM_ORDER.map((systemId) => {
    const systemLibrary = libraryGames.filter((game) => game.system === systemId);
    return {
      ...SYSTEMS[systemId],
      gameCount: systemLibrary.length,
      coreInstalled: Boolean(coreStatus[systemId]?.installed),
      coreVersion: coreStatus[systemId]?.version || null,
      biosStatus: biosStatus[systemId]?.status || "not required"
    };
  });
}

function buildRecentGames(libraryGames, limit = 8) {
  return [...libraryGames]
    .filter((game) => game.lastPlayed)
    .sort((left, right) => String(right.lastPlayed).localeCompare(String(left.lastPlayed)))
    .slice(0, limit);
}

function buildFavoriteGames(libraryGames, limit = 8) {
  return libraryGames.filter((game) => game.favorite).slice(0, limit);
}

async function buildBootstrap() {
  const library = await services.libraryManager.getLibrary();
  const libraryGames = Array.isArray(library?.games) ? library.games : [];
  const recentGames = buildRecentGames(libraryGames, 8);
  const favoriteGames = buildFavoriteGames(libraryGames, 8);
  const biosStatus = await services.biosManager.getBIOSStatus();
  const coreStatus = await services.coreManager.getOverview();
  const settings = await services.settingsManager.loadSettings();
  const inputMappings = await services.inputManager.getInputMappings();
  const recentSessions = await services.sessionManager.getRecentSessions(8);
  const systemInfo = await services.emulationManager.getSystemInfo();
  const startupLaunchPath = pendingLaunchPath;
  pendingLaunchPath = null;

  return {
    productName: "Nexus Retro",
    tagLine: "Multi-Core Emulator System",
    host: {
      platform: process.platform,
      release: os.release(),
      memoryGb: Number((os.totalmem() / 1024 / 1024 / 1024).toFixed(1)),
      cpuModel: os.cpus()[0]?.model || "Unknown CPU"
    },
    directories: {
      roms: services.paths.romSystemDirs,
      bios: services.paths.biosRoot,
      saves: services.paths.savesRoot,
      states: services.paths.statesRoot,
      screenshots: services.paths.screenshotsRoot,
      cores: services.paths.coreSystemDirs
    },
    settings,
    inputMappings,
    library: {
      scannedAt: library?.scannedAt || null,
      games: libraryGames
    },
    recentGames,
    favoriteGames,
    recentSessions,
    biosStatus,
    coreStatus,
    systems: createSystemCards(libraryGames, coreStatus, biosStatus),
    runtime: systemInfo,
    startupLaunchPath,
    logs: services.logger.list().slice(-24)
  };
}

function registerHandler(channel, handler) {
  ipcMain.handle(channel, async (_event, payload) => {
    try {
      return await handler(payload || {});
    } catch (error) {
      services?.logger.error(`IPC failure on ${channel}.`, {
        message: error.message
      });
      emit("retro:status", {
        kind: "error",
        message: error.message
      });
      dialog.showErrorBox("Nexus Retro", error.message);
      throw error;
    }
  });
}

async function chooseDirectory(options = {}) {
  const result = await dialog.showOpenDialog(mainWindow || undefined, {
    title: options.title || "Choose a folder",
    properties: ["openDirectory"]
  });

  return {
    canceled: result.canceled,
    path: result.filePaths[0] || null
  };
}

async function chooseFile(options = {}) {
  const properties = [options.multiple ? "multiSelections" : null, "openFile"].filter(Boolean);
  const result = await dialog.showOpenDialog(mainWindow || undefined, {
    title: options.title || "Choose a file",
    properties,
    filters: options.filters || []
  });

  return {
    canceled: result.canceled,
    path: result.filePaths[0] || null,
    paths: result.filePaths || []
  };
}

async function chooseSavePath(options = {}) {
  const result = await dialog.showSaveDialog(mainWindow || undefined, {
    title: options.title || "Save file",
    defaultPath: options.defaultPath
  });

  return {
    canceled: result.canceled,
    path: result.filePath || null
  };
}

function registerIpcHandlers() {
  registerHandler("retro:get-bootstrap", () => buildBootstrap());

  registerHandler("retro:dialog:directory", (payload) => chooseDirectory(payload));
  registerHandler("retro:dialog:file", (payload) => chooseFile(payload));
  registerHandler("retro:dialog:save", (payload) => chooseSavePath(payload));

  registerHandler("retro:settings:load", () => services.settingsManager.loadSettings());
  registerHandler("retro:settings:save", (payload) => services.settingsManager.saveSettings(payload));
  registerHandler("retro:settings:reset", () => services.settingsManager.resetSettings());
  registerHandler("retro:settings:export", async (payload) => {
    const output =
      payload.path ||
      (await chooseSavePath({
        title: "Export Nexus Retro settings",
        defaultPath: path.join(
          services.paths.configDir,
          `nexus-retro-settings-${Date.now()}.json`
        )
      })).path;

    if (!output) {
      return {
        canceled: true
      };
    }

    return services.settingsManager.exportSettings(output);
  });
  registerHandler("retro:settings:import", async (payload) => {
    const source =
      payload.path ||
      (await chooseFile({
        title: "Import Nexus Retro settings",
        filters: [{ name: "JSON", extensions: ["json"] }]
      })).path;

    if (!source) {
      return {
        canceled: true
      };
    }

    return services.settingsManager.importSettings(source);
  });

  registerHandler("retro:library:scan", () => services.libraryManager.scanLibrary());
  registerHandler("retro:library:rescan", () => services.libraryManager.rescanLibrary());
  registerHandler("retro:library:get", () => services.libraryManager.getLibrary());
  registerHandler("retro:library:by-system", (payload) =>
    services.libraryManager.getGamesBySystem(payload.system)
  );
  registerHandler("retro:library:search", (payload) =>
    services.libraryManager.searchGames(payload.query)
  );
  registerHandler("retro:library:recent", () => services.libraryManager.getRecentGames());
  registerHandler("retro:library:favorites", () => services.libraryManager.getFavoriteGames());

  registerHandler("retro:cores:install-all", () => services.coreManager.installAllCores());
  registerHandler("retro:cores:install", (payload) => services.coreManager.installCore(payload.system));
  registerHandler("retro:cores:update", (payload) => services.coreManager.updateCore(payload.system));
  registerHandler("retro:cores:update-all", () => services.coreManager.updateAllCores());
  registerHandler("retro:cores:check", (payload) => services.coreManager.checkCoreInstalled(payload.system));
  registerHandler("retro:cores:verify", (payload) => services.coreManager.verifyCore(payload.system));
  registerHandler("retro:cores:path", (payload) => services.coreManager.getCorePath(payload.system));
  registerHandler("retro:cores:version", (payload) =>
    services.coreManager.getInstalledCoreVersion(payload.system)
  );
  registerHandler("retro:cores:overview", () => services.coreManager.getOverview());

  registerHandler("retro:bios:scan", () => services.biosManager.scanBIOS());
  registerHandler("retro:bios:check", (payload) =>
    services.biosManager.checkBIOSForSystem(payload.system)
  );
  registerHandler("retro:bios:status", () => services.biosManager.getBIOSStatus());
  registerHandler("retro:bios:set-directory", async (payload) => {
    const biosDirectory = payload.path || (await chooseDirectory({ title: "Choose BIOS folder" })).path;
    if (!biosDirectory) {
      return {
        canceled: true
      };
    }

    return services.biosManager.setBIOSDirectory(biosDirectory);
  });
  registerHandler("retro:bios:import", async (payload) => {
    const selection =
      payload.paths?.length
        ? { paths: payload.paths }
        : await chooseFile({
            title: "Import BIOS files",
            multiple: true,
            filters: [{ name: "BIOS Files", extensions: ["bin", "rom", "bios"] }]
          });

    if (!selection.paths?.length) {
      return {
        canceled: true,
        imported: [],
        ignored: []
      };
    }

    return services.biosManager.importBIOSFiles(selection.paths);
  });

  registerHandler("retro:metadata:get", (payload) =>
    services.metadataManager.getGameMetadata(payload.gameId)
  );
  registerHandler("retro:metadata:save", (payload) =>
    services.metadataManager.saveGameMetadata(payload.gameId, payload.data)
  );
  registerHandler("retro:metadata:import-cover", async (payload) => {
    const source =
      payload.filePath ||
      (await chooseFile({
        title: "Choose cover art",
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "bmp"] }]
      })).path;

    if (!source) {
      return {
        canceled: true
      };
    }

    return services.metadataManager.importCoverArt(payload.gameId, source);
  });
  registerHandler("retro:metadata:import-screenshot", async (payload) => {
    const source =
      payload.filePath ||
      (await chooseFile({
        title: "Choose screenshot",
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "bmp"] }]
      })).path;

    if (!source) {
      return {
        canceled: true
      };
    }

    return services.metadataManager.importScreenshot(payload.gameId, source);
  });
  registerHandler("retro:metadata:export", async (payload) => {
    const output =
      payload.path ||
      (await chooseSavePath({
        title: "Export metadata",
        defaultPath: path.join(
          services.paths.configDir,
          `nexus-retro-metadata-${Date.now()}.json`
        )
      })).path;

    if (!output) {
      return {
        canceled: true
      };
    }

    return services.metadataManager.exportMetadata(output);
  });
  registerHandler("retro:metadata:import", async (payload) => {
    const source =
      payload.path ||
      (await chooseFile({
        title: "Import metadata",
        filters: [{ name: "JSON", extensions: ["json"] }]
      })).path;

    if (!source) {
      return {
        canceled: true
      };
    }

    return services.metadataManager.importMetadata(source);
  });
  registerHandler("retro:metadata:screenshots", (payload) =>
    services.metadataManager.listScreenshotsForGame(payload.gameId)
  );

  registerHandler("retro:sessions:start", (payload) =>
    services.sessionManager.startGameSession(payload.gameId)
  );
  registerHandler("retro:sessions:end", (payload) =>
    services.sessionManager.endGameSession(payload.gameId)
  );
  registerHandler("retro:sessions:recent", () => services.sessionManager.getRecentSessions());

  registerHandler("retro:input:get", () => services.inputManager.getInputMappings());
  registerHandler("retro:input:set", (payload) =>
    services.inputManager.setInputMapping(payload.system, payload.mapping)
  );
  registerHandler("retro:input:reset", (payload) =>
    services.inputManager.resetInputMappings(payload.system)
  );

  registerHandler("retro:emulation:load-core", (payload) =>
    services.emulationManager.loadCore(payload.system)
  );
  registerHandler("retro:emulation:unload-core", () => services.emulationManager.unloadCore());
  registerHandler("retro:emulation:load-rom", (payload) =>
    services.emulationManager.loadROM(payload.path)
  );
  registerHandler("retro:emulation:start", () => services.emulationManager.startEmulation());
  registerHandler("retro:emulation:pause", () => services.emulationManager.pauseEmulation());
  registerHandler("retro:emulation:resume", () => services.emulationManager.resumeEmulation());
  registerHandler("retro:emulation:stop", () => services.emulationManager.stopEmulation());
  registerHandler("retro:emulation:run-frame", () => services.emulationManager.runFrame());
  registerHandler("retro:emulation:get-framebuffer", () =>
    services.emulationManager.getFrameBuffer()
  );
  registerHandler("retro:emulation:send-input", (payload) =>
    services.emulationManager.sendInput(payload.button, payload.state)
  );
  registerHandler("retro:emulation:save-state", (payload) =>
    services.emulationManager.saveState(payload.slot)
  );
  registerHandler("retro:emulation:load-state", (payload) =>
    services.emulationManager.loadState(payload.slot)
  );
  registerHandler("retro:emulation:quick-save", () => services.emulationManager.quickSave());
  registerHandler("retro:emulation:quick-load", () => services.emulationManager.quickLoad());
  registerHandler("retro:emulation:screenshot", () =>
    services.emulationManager.takeScreenshot()
  );
  registerHandler("retro:emulation:info", () => services.emulationManager.getSystemInfo());
}

async function bootServices() {
  const paths = createRuntimePaths({ app, projectRoot });
  await ensureRuntimePaths(paths);
  app.setAppLogsPath(paths.logsDir);

  const logger = createLogger({
    filePath: path.join(paths.logsDir, "nexus-retro.log"),
    onEntry: (entry) => emit("retro:log", entry)
  });

  const settingsManager = createSettingsManager({ paths, logger: logger.child("settings") });
  const metadataManager = createMetadataManager({ paths, logger: logger.child("metadata") });
  const sessionManager = createSessionManager({ paths, logger: logger.child("sessions") });
  const inputManager = createInputManager({ paths, logger: logger.child("input") });
  const libraryManager = createLibraryManager({
    paths,
    logger: logger.child("library"),
    settingsManager,
    metadataManager,
    sessionManager
  });
  const biosManager = createBiosManager({
    paths,
    logger: logger.child("bios"),
    settingsManager
  });
  const coreManager = createCoreManager({
    paths,
    logger: logger.child("cores"),
    emitProgress: (payload) => emit("retro:core-progress", payload)
  });
  const emulationManager = await createEmulationManager({
    paths,
    logger: logger.child("emulation"),
    coreManager,
    settingsManager,
    sessionManager
  });

  services = {
    paths,
    logger,
    settingsManager,
    metadataManager,
    sessionManager,
    inputManager,
    libraryManager,
    biosManager,
    coreManager,
    emulationManager
  };

  logger.info("Booted Nexus Retro services.", {
    projectRoot,
    writableRoot: paths.writableRoot,
    hardwareAcceleration: "disabled"
  });
}

process.on("uncaughtException", (error) => {
  services?.logger.error("Uncaught exception.", { message: error.message });
});

process.on("unhandledRejection", (reason) => {
  services?.logger.error("Unhandled promise rejection.", {
    message: reason?.message || String(reason)
  });
});

app.on("second-instance", (_event, argv) => {
  const launchPath = resolveLaunchPathFromArgv(argv);
  if (launchPath) {
    queueLaunchPath(launchPath);
    return;
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }

    mainWindow.show();
    mainWindow.focus();
  }
});

app.on("open-file", (event, filePath) => {
  event.preventDefault();
  queueLaunchPath(filePath);
});

app.whenReady().then(async () => {
  await bootServices();
  const initialLaunchPath = resolveLaunchPathFromArgv(process.argv);
  if (initialLaunchPath) {
    queueLaunchPath(initialLaunchPath);
  }
  registerIpcHandlers();
  await createMainWindow();

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", async () => {
  try {
    await services?.emulationManager.stopEmulation();
  } catch {
    // Shutdown should remain graceful even if no game is running.
  }
});
