import { mergeDeep, readJson, writeJson } from "./json-store.js";
import { SYSTEM_ORDER } from "../../src/systems/systems.js";

function createDefaultMappings() {
  return {
    globalHotkeys: {
      pause: "Escape",
      fullscreen: "F11",
      saveState: "F5",
      loadState: "F8",
      screenshot: "F12",
      exitGame: "Shift+Escape"
    },
    systems: {
      gbc: {
        Up: "ArrowUp",
        Down: "ArrowDown",
        Left: "ArrowLeft",
        Right: "ArrowRight",
        A: "KeyX",
        B: "KeyZ",
        Start: "Enter",
        Select: "ShiftRight"
      },
      gba: {
        Up: "ArrowUp",
        Down: "ArrowDown",
        Left: "ArrowLeft",
        Right: "ArrowRight",
        A: "KeyX",
        B: "KeyZ",
        L: "KeyA",
        R: "KeyS",
        Start: "Enter",
        Select: "ShiftRight"
      },
      snes: {
        Up: "ArrowUp",
        Down: "ArrowDown",
        Left: "ArrowLeft",
        Right: "ArrowRight",
        A: "KeyX",
        B: "KeyZ",
        X: "KeyS",
        Y: "KeyA",
        L: "KeyQ",
        R: "KeyW",
        Start: "Enter",
        Select: "ShiftRight"
      },
      n64: {
        Up: "ArrowUp",
        Down: "ArrowDown",
        Left: "ArrowLeft",
        Right: "ArrowRight",
        A: "KeyX",
        B: "KeyZ",
        Start: "Enter",
        L: "KeyQ",
        R: "KeyW",
        Z: "ShiftRight",
        CUp: "KeyI",
        CDown: "KeyK",
        CLeft: "KeyJ",
        CRight: "KeyL",
        AnalogUp: "KeyT",
        AnalogDown: "KeyG",
        AnalogLeft: "KeyF",
        AnalogRight: "KeyH"
      }
    }
  };
}

export function createInputManager({ paths, logger }) {
  let mappingsCache = null;

  async function loadMappings() {
    const defaults = createDefaultMappings();
    const current = await readJson(paths.inputMappingFile, defaults);
    const merged = mergeDeep(defaults, current);
    mappingsCache = merged;
    return structuredClone(merged);
  }

  async function persistMappings(nextMappings) {
    await writeJson(paths.inputMappingFile, nextMappings);
    mappingsCache = nextMappings;
    return structuredClone(nextMappings);
  }

  async function getInputMappings() {
    return mappingsCache || loadMappings();
  }

  async function setInputMapping(system, mapping) {
    const current = mappingsCache || (await loadMappings());
    const nextMappings = structuredClone(current);

    if (system === "global") {
      nextMappings.globalHotkeys = {
        ...nextMappings.globalHotkeys,
        ...(mapping || {})
      };
    } else {
      nextMappings.systems[system] = {
        ...(nextMappings.systems[system] || {}),
        ...(mapping || {})
      };
    }

    logger.info("Updated input mapping.", { system });
    return persistMappings(nextMappings);
  }

  async function resetInputMappings(system) {
    const defaults = createDefaultMappings();
    const current = mappingsCache || (await loadMappings());
    const nextMappings = structuredClone(current);

    if (!system || system === "all") {
      logger.info("Reset all input mappings.");
      return persistMappings(defaults);
    }

    if (system === "global") {
      nextMappings.globalHotkeys = defaults.globalHotkeys;
    } else if (SYSTEM_ORDER.includes(system)) {
      nextMappings.systems[system] = defaults.systems[system];
    }

    logger.info("Reset input mappings.", { system });
    return persistMappings(nextMappings);
  }

  return {
    getInputMappings,
    setInputMapping,
    resetInputMappings
  };
}
