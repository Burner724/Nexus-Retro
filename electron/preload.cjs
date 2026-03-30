/*
 * electron/preload.cjs is the safe bridge between the Electron main process and the renderer.
 * It exposes the Nexus Retro desktop API surface without enabling raw Node access in the UI.
 */
const { contextBridge, ipcRenderer } = require("electron");

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

function detectControllers() {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
    return [];
  }

  return Array.from(navigator.getGamepads() || [])
    .filter(Boolean)
    .map((gamepad) => ({
      id: gamepad.id,
      index: gamepad.index,
      connected: gamepad.connected,
      mapping: gamepad.mapping,
      buttons: gamepad.buttons.length,
      axes: gamepad.axes.length
    }));
}

contextBridge.exposeInMainWorld("helixRetro", {
  getBootstrap: () => ipcRenderer.invoke("retro:get-bootstrap"),
  dialogs: {
    chooseDirectory: (payload) => ipcRenderer.invoke("retro:dialog:directory", payload),
    chooseFile: (payload) => ipcRenderer.invoke("retro:dialog:file", payload),
    chooseSavePath: (payload) => ipcRenderer.invoke("retro:dialog:save", payload)
  },
  settings: {
    load: () => ipcRenderer.invoke("retro:settings:load"),
    save: (payload) => ipcRenderer.invoke("retro:settings:save", payload),
    reset: () => ipcRenderer.invoke("retro:settings:reset"),
    export: (payload) => ipcRenderer.invoke("retro:settings:export", payload),
    import: (payload) => ipcRenderer.invoke("retro:settings:import", payload)
  },
  library: {
    scan: () => ipcRenderer.invoke("retro:library:scan"),
    rescan: () => ipcRenderer.invoke("retro:library:rescan"),
    get: () => ipcRenderer.invoke("retro:library:get"),
    getGamesBySystem: (payload) => ipcRenderer.invoke("retro:library:by-system", payload),
    searchGames: (payload) => ipcRenderer.invoke("retro:library:search", payload),
    getRecentGames: () => ipcRenderer.invoke("retro:library:recent"),
    getFavoriteGames: () => ipcRenderer.invoke("retro:library:favorites")
  },
  cores: {
    installAllCores: () => ipcRenderer.invoke("retro:cores:install-all"),
    installCore: (payload) => ipcRenderer.invoke("retro:cores:install", payload),
    updateCore: (payload) => ipcRenderer.invoke("retro:cores:update", payload),
    updateAllCores: () => ipcRenderer.invoke("retro:cores:update-all"),
    checkCoreInstalled: (payload) => ipcRenderer.invoke("retro:cores:check", payload),
    verifyCore: (payload) => ipcRenderer.invoke("retro:cores:verify", payload),
    getCorePath: (payload) => ipcRenderer.invoke("retro:cores:path", payload),
    getInstalledCoreVersion: (payload) => ipcRenderer.invoke("retro:cores:version", payload),
    getOverview: () => ipcRenderer.invoke("retro:cores:overview")
  },
  bios: {
    scanBIOS: () => ipcRenderer.invoke("retro:bios:scan"),
    checkBIOSForSystem: (payload) => ipcRenderer.invoke("retro:bios:check", payload),
    getBIOSStatus: () => ipcRenderer.invoke("retro:bios:status"),
    setBIOSDirectory: (payload) => ipcRenderer.invoke("retro:bios:set-directory", payload),
    importBIOSFiles: (payload) => ipcRenderer.invoke("retro:bios:import", payload)
  },
  metadata: {
    getGameMetadata: (payload) => ipcRenderer.invoke("retro:metadata:get", payload),
    saveGameMetadata: (payload) => ipcRenderer.invoke("retro:metadata:save", payload),
    importCoverArt: (payload) => ipcRenderer.invoke("retro:metadata:import-cover", payload),
    importScreenshot: (payload) => ipcRenderer.invoke("retro:metadata:import-screenshot", payload),
    exportMetadata: (payload) => ipcRenderer.invoke("retro:metadata:export", payload),
    importMetadata: (payload) => ipcRenderer.invoke("retro:metadata:import", payload),
    getScreenshotsForGame: (payload) => ipcRenderer.invoke("retro:metadata:screenshots", payload)
  },
  sessions: {
    startGameSession: (payload) => ipcRenderer.invoke("retro:sessions:start", payload),
    endGameSession: (payload) => ipcRenderer.invoke("retro:sessions:end", payload),
    getRecentSessions: () => ipcRenderer.invoke("retro:sessions:recent")
  },
  input: {
    detectControllers,
    getInputMappings: () => ipcRenderer.invoke("retro:input:get"),
    setInputMapping: (payload) => ipcRenderer.invoke("retro:input:set", payload),
    resetInputMappings: (payload) => ipcRenderer.invoke("retro:input:reset", payload)
  },
  emulation: {
    loadCore: (payload) => ipcRenderer.invoke("retro:emulation:load-core", payload),
    unloadCore: () => ipcRenderer.invoke("retro:emulation:unload-core"),
    loadROM: (payload) => ipcRenderer.invoke("retro:emulation:load-rom", payload),
    startEmulation: () => ipcRenderer.invoke("retro:emulation:start"),
    pauseEmulation: () => ipcRenderer.invoke("retro:emulation:pause"),
    resumeEmulation: () => ipcRenderer.invoke("retro:emulation:resume"),
    stopEmulation: () => ipcRenderer.invoke("retro:emulation:stop"),
    runFrame: () => ipcRenderer.invoke("retro:emulation:run-frame"),
    getFrameBuffer: () => ipcRenderer.invoke("retro:emulation:get-framebuffer"),
    sendInput: (payload) => ipcRenderer.invoke("retro:emulation:send-input", payload),
    saveState: (payload) => ipcRenderer.invoke("retro:emulation:save-state", payload),
    loadState: (payload) => ipcRenderer.invoke("retro:emulation:load-state", payload),
    quickSave: () => ipcRenderer.invoke("retro:emulation:quick-save"),
    quickLoad: () => ipcRenderer.invoke("retro:emulation:quick-load"),
    takeScreenshot: () => ipcRenderer.invoke("retro:emulation:screenshot"),
    getSystemInfo: () => ipcRenderer.invoke("retro:emulation:info")
  },
  onLog: (callback) => subscribe("retro:log", callback),
  onLaunchRequest: (callback) => subscribe("retro:launch-request", callback),
  onCoreProgress: (callback) => subscribe("retro:core-progress", callback),
  onStatus: (callback) => subscribe("retro:status", callback)
});
