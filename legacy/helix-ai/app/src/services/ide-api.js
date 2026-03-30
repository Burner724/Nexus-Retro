function getIdeBridge() {
  if (!window.helix?.ide) {
    throw new Error("Helix IDE bridge is unavailable.");
  }

  return window.helix.ide;
}

export const ideApi = {
  openSpecsWindow() {
    if (!window.helix?.openSpecsWindow) {
      throw new Error("Specs window is unavailable.");
    }

    return window.helix.openSpecsWindow();
  },
  sendChat(payload) {
    if (!window.helix?.sendChat) {
      throw new Error("Helix chat is unavailable.");
    }

    return window.helix.sendChat(payload);
  },
  getBootstrap() {
    return getIdeBridge().getBootstrap();
  },
  listWorkspace(payload) {
    return getIdeBridge().listWorkspace(payload);
  },
  openFile(payload) {
    return getIdeBridge().openFile(payload);
  },
  saveFile(payload) {
    return getIdeBridge().saveFile(payload);
  },
  search(payload) {
    return getIdeBridge().search(payload);
  },
  getMemory(payload) {
    return getIdeBridge().getMemory(payload);
  },
  saveMemory(payload) {
    return getIdeBridge().saveMemory(payload);
  },
  getSystem() {
    return getIdeBridge().getSystem();
  },
  runCommand(payload) {
    return getIdeBridge().runCommand(payload);
  },
  stopCommand(payload) {
    return getIdeBridge().stopCommand(payload);
  },
  runAction(payload) {
    return getIdeBridge().runAction(payload);
  },
  onStage(callback) {
    return getIdeBridge().onStage(callback);
  },
  onLog(callback) {
    return getIdeBridge().onLog(callback);
  },
  onTerminal(callback) {
    return getIdeBridge().onTerminal(callback);
  }
};
