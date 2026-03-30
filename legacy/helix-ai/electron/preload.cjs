const { contextBridge, ipcRenderer } = require("electron");

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld("helix", {
  getBootstrap: () => ipcRenderer.invoke("helix:get-bootstrap"),
  openSpecsWindow: () => ipcRenderer.invoke("helix:open-specs-window"),
  getSpecs: () => ipcRenderer.invoke("helix:get-specs"),
  sendChat: (payload) => ipcRenderer.invoke("helix:send-chat", payload),
  runAction: (payload) => ipcRenderer.invoke("helix:run-action", payload),
  rememberNote: (payload) => ipcRenderer.invoke("helix:remember-note", payload),
  importVisionImage: (payload) => ipcRenderer.invoke("helix:import-vision-image", payload),
  captureVisionScreen: (payload) => ipcRenderer.invoke("helix:capture-vision-screen", payload),
  onConsole: (callback) => subscribe("helix:console", callback),
  onStatus: (callback) => subscribe("helix:status", callback),
  ide: {
    getBootstrap: () => ipcRenderer.invoke("helix:ide-bootstrap"),
    listWorkspace: (payload) => ipcRenderer.invoke("helix:ide-list-workspace", payload),
    openFile: (payload) => ipcRenderer.invoke("helix:ide-open-file", payload),
    saveFile: (payload) => ipcRenderer.invoke("helix:ide-save-file", payload),
    search: (payload) => ipcRenderer.invoke("helix:ide-search", payload),
    getMemory: (payload) => ipcRenderer.invoke("helix:ide-memory", payload),
    saveMemory: (payload) => ipcRenderer.invoke("helix:ide-save-memory", payload),
    getSystem: () => ipcRenderer.invoke("helix:ide-system"),
    runCommand: (payload) => ipcRenderer.invoke("helix:ide-run-command", payload),
    stopCommand: (payload) => ipcRenderer.invoke("helix:ide-stop-command", payload),
    runAction: (payload) => ipcRenderer.invoke("helix:ide-run-action", payload),
    onStage: (callback) => subscribe("helix:ide-stage", callback),
    onLog: (callback) => subscribe("helix:ide-log", callback),
    onTerminal: (callback) => subscribe("helix:ide-terminal", callback)
  }
});
