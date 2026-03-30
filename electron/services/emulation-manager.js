import path from "node:path";
import fs from "fs-extra";
import { nativeImage } from "electron";
import { detectSystemFromPath, SYSTEMS } from "../../src/systems/systems.js";
import { cleanTitleFromFilename, createGameId } from "../../src/utils/game-utils.js";
import { loadNativeBridge } from "./native-bridge.js";

function hexToRgb(hex) {
  const normalized = String(hex || "#ffffff").replace("#", "");
  const value = Number.parseInt(normalized, 16);
  return {
    red: (value >> 16) & 255,
    green: (value >> 8) & 255,
    blue: value & 255
  };
}

function createFallbackBridge() {
  const state = {
    system: "gbc",
    corePath: "",
    romPath: "",
    running: false,
    paused: false,
    frameCount: 0,
    inputs: {}
  };

  function getResolution() {
    return SYSTEMS[state.system]?.defaultResolution || { width: 320, height: 240 };
  }

  function buildBuffer() {
    const resolution = getResolution();
    const { width, height } = resolution;
    const pixels = Buffer.alloc(width * height * 4);
    const accent = hexToRgb(SYSTEMS[state.system]?.accent || "#60a5fa");

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        const wave =
          Math.sin((x + state.frameCount * 2) / 18) * 24 +
          Math.cos((y - state.frameCount) / 21) * 20;
        const pulse = state.inputs.A ? 40 : 0;
        const warm = state.inputs.B ? 30 : 0;
        const light = Math.max(0, Math.min(255, 36 + wave + (y / height) * 110));

        pixels[index] = Math.max(0, Math.min(255, accent.red * 0.45 + light + pulse));
        pixels[index + 1] = Math.max(0, Math.min(255, accent.green * 0.55 + light));
        pixels[index + 2] = Math.max(0, Math.min(255, accent.blue * 0.6 + light + warm));
        pixels[index + 3] = 255;
      }
    }

    const scanlineStrength = state.paused ? 0 : 0.14;
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        pixels[index] = Math.round(pixels[index] * (1 - scanlineStrength));
        pixels[index + 1] = Math.round(pixels[index + 1] * (1 - scanlineStrength));
        pixels[index + 2] = Math.round(pixels[index + 2] * (1 - scanlineStrength));
      }
    }

    return {
      width,
      height,
      pixels,
      frameCount: state.frameCount
    };
  }

  return {
    loadCore(system, corePath = "") {
      state.system = system;
      state.corePath = corePath;
      return {
        ok: true,
        system,
        corePath
      };
    },
    unloadCore() {
      state.corePath = "";
      return {
        ok: true
      };
    },
    loadROM(romPath) {
      state.romPath = romPath;
      state.frameCount = 0;
      return {
        ok: true,
        romPath
      };
    },
    startEmulation() {
      state.running = true;
      state.paused = false;
      return {
        ok: true,
        running: true
      };
    },
    pauseEmulation() {
      state.paused = true;
      return {
        ok: true,
        paused: true
      };
    },
    resumeEmulation() {
      state.paused = false;
      state.running = true;
      return {
        ok: true,
        paused: false
      };
    },
    stopEmulation() {
      state.running = false;
      state.paused = false;
      return {
        ok: true,
        running: false
      };
    },
    runFrame() {
      if (state.running && !state.paused) {
        state.frameCount += 1;
      }
      return {
        ok: true,
        frameCount: state.frameCount
      };
    },
    getFrameBuffer() {
      return buildBuffer();
    },
    sendInput(button, pressed) {
      state.inputs[button] = Boolean(pressed);
      return {
        ok: true
      };
    },
    saveState(slot, filePath) {
      const payload = {
        slot,
        state: structuredClone(state)
      };
      fs.writeJsonSync(filePath, payload, { spaces: 2 });
      return {
        ok: true,
        slot,
        filePath
      };
    },
    loadState(_slot, filePath) {
      const payload = fs.readJsonSync(filePath);
      Object.assign(state, payload.state);
      return {
        ok: true,
        filePath
      };
    },
    takeScreenshot() {
      return buildBuffer();
    },
    getSystemInfo() {
      return {
        system: state.system,
        corePath: state.corePath,
        romPath: state.romPath,
        running: state.running,
        paused: state.paused,
        frameCount: state.frameCount
      };
    }
  };
}

export async function createEmulationManager({
  paths,
  logger,
  coreManager,
  settingsManager,
  sessionManager
}) {
  const bridgeInfo = await loadNativeBridge(paths, logger.child("native"));
  const bridge = bridgeInfo.bridge || createFallbackBridge();

  const runtime = {
    bridge,
    bridgeMode: bridgeInfo.bridgeMode,
    bridgePath: bridgeInfo.bridgePath,
    currentSystem: null,
    currentGame: null
  };

  function buildStatePath(slot) {
    if (!runtime.currentGame) {
      throw new Error("No game is currently loaded.");
    }

    return path.join(paths.statesRoot, `${runtime.currentGame.id}-slot-${slot}.json`);
  }

  async function persistStateSnapshot(slot, kind = "manual") {
    if (!runtime.currentGame) {
      throw new Error("No game is currently loaded.");
    }

    const slotKey = String(slot);
    const bridgeSlot = Number.isFinite(Number(slot)) ? Number(slot) : 0;
    const filePath = buildStatePath(slotKey);
    await fs.ensureDir(path.dirname(filePath));

    const result = runtime.bridge.saveState(bridgeSlot, filePath);
    await sessionManager.recordStateSave(runtime.currentGame.id, slotKey, filePath, kind);

    return {
      ...result,
      slot: slotKey,
      filePath
    };
  }

  async function loadCore(system) {
    const corePath = (await coreManager.getCorePath(system)) || "";
    const result = runtime.bridge.loadCore(system, corePath);
    runtime.currentSystem = system;
    logger.info("Loaded runtime core.", {
      system,
      corePath,
      bridgeMode: runtime.bridgeMode
    });
    return {
      ...result,
      system,
      corePath,
      coreInstalled: Boolean(corePath),
      bridgeMode: runtime.bridgeMode
    };
  }

  async function unloadCore() {
    runtime.currentSystem = null;
    runtime.currentGame = null;
    return runtime.bridge.unloadCore();
  }

  async function loadROM(romPath) {
    const system = detectSystemFromPath(romPath);
    if (!system) {
      throw new Error("Nexus Retro could not determine the target system from that ROM file.");
    }

    if (runtime.currentSystem !== system) {
      await loadCore(system);
    }

    const id = createGameId(system, romPath);
    runtime.currentGame = {
      id,
      system,
      title: cleanTitleFromFilename(path.basename(romPath)),
      romPath
    };

    const result = runtime.bridge.loadROM(romPath);
    logger.info("Loaded ROM.", {
      system,
      romPath
    });
    return {
      ...result,
      game: structuredClone(runtime.currentGame)
    };
  }

  async function startEmulation() {
    if (!runtime.currentGame) {
      throw new Error("Load a ROM before starting emulation.");
    }

    const result = runtime.bridge.startEmulation();
    await sessionManager.startGameSession(runtime.currentGame.id);
    logger.info("Started emulation.", {
      gameId: runtime.currentGame.id,
      bridgeMode: runtime.bridgeMode
    });
    return {
      ...result,
      game: structuredClone(runtime.currentGame)
    };
  }

  async function pauseEmulation() {
    logger.info("Paused emulation.");
    return runtime.bridge.pauseEmulation();
  }

  async function resumeEmulation() {
    logger.info("Resumed emulation.");
    return runtime.bridge.resumeEmulation();
  }

  async function stopEmulation() {
    let resumeSaved = false;

    if (runtime.currentGame) {
      try {
        await persistStateSnapshot("resume", "resume");
        resumeSaved = true;
      } catch (error) {
        logger.warn("Unable to save resume snapshot.", {
          gameId: runtime.currentGame.id,
          message: error.message
        });
      }

      await sessionManager.endGameSession(runtime.currentGame.id);
    }

    const result = runtime.bridge.stopEmulation();
    logger.info("Stopped emulation.", {
      gameId: runtime.currentGame?.id || null,
      resumeSaved
    });
    runtime.currentGame = null;
    return result;
  }

  async function runFrame() {
    return runtime.bridge.runFrame();
  }

  async function getFrameBuffer() {
    const frame = runtime.bridge.getFrameBuffer();
    return {
      width: frame.width,
      height: frame.height,
      frameCount: frame.frameCount,
      pixels: frame.pixels.toString("base64"),
      encoding: "base64"
    };
  }

  async function sendInput(button, state) {
    return runtime.bridge.sendInput(button, state);
  }

  async function saveState(slot) {
    const slotKey = String(slot);
    const result = await persistStateSnapshot(slotKey, slotKey === "resume" ? "resume" : "manual");
    logger.info("Saved state.", {
      slot: slotKey,
      filePath: result.filePath
    });
    return result;
  }

  async function loadState(slot) {
    const slotKey = String(slot);
    const bridgeSlot = Number.isFinite(Number(slot)) ? Number(slot) : 0;
    const filePath = buildStatePath(slotKey);
    if (!(await fs.pathExists(filePath))) {
      throw new Error(`Save state slot ${slotKey} is empty.`);
    }

    logger.info("Loaded state.", {
      slot: slotKey,
      filePath
    });
    const result = runtime.bridge.loadState(bridgeSlot, filePath);
    await sessionManager.recordStateLoad(runtime.currentGame.id, slotKey, filePath);
    return {
      ...result,
      slot: slotKey
    };
  }

  async function quickSave() {
    return saveState(0);
  }

  async function quickLoad() {
    return loadState(0);
  }

  async function takeScreenshot() {
    if (!runtime.currentGame) {
      throw new Error("A game must be running before you can take a screenshot.");
    }

    const frame = runtime.bridge.takeScreenshot();
    const image = nativeImage.createFromBitmap(frame.pixels, {
      width: frame.width,
      height: frame.height,
      scaleFactor: 1
    });

    const outputDirectory = path.join(paths.screenshotGameRoot, runtime.currentGame.id);
    const outputPath = path.join(outputDirectory, `capture-${Date.now()}.png`);
    await fs.ensureDir(outputDirectory);
    await fs.writeFile(outputPath, image.toPNG());
    logger.info("Captured screenshot.", {
      outputPath
    });
    return {
      path: outputPath
    };
  }

  async function getSystemInfo() {
    const runtimeInfo = runtime.bridge.getSystemInfo();
    const settings = await settingsManager.loadSettings();
    const system = runtime.currentSystem || runtimeInfo.system;
    const corePath = system ? await coreManager.getCorePath(system) : null;
    const currentStats = runtime.currentGame
      ? await sessionManager.getGameStats(runtime.currentGame.id)
      : null;

    return {
      ...runtimeInfo,
      bridgeMode: runtime.bridgeMode,
      bridgePath: runtime.bridgePath,
      system,
      coreInstalled: Boolean(corePath),
      corePath,
      game: runtime.currentGame ? structuredClone(runtime.currentGame) : null,
      stateSlots: Object.keys(currentStats?.saveStates || {}),
      resumeAvailable: Boolean(currentStats?.saveStates?.resume?.filePath),
      performancePreset: settings.general?.performancePreset || "balanced"
    };
  }

  return {
    loadCore,
    unloadCore,
    loadROM,
    startEmulation,
    pauseEmulation,
    resumeEmulation,
    stopEmulation,
    runFrame,
    getFrameBuffer,
    sendInput,
    saveState,
    loadState,
    quickSave,
    quickLoad,
    takeScreenshot,
    captureScreenshot: takeScreenshot,
    getSystemInfo
  };
}
