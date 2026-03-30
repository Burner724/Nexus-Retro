/**
 * systems.js is the single source of truth for supported platforms.
 * It defines ids, names, file extensions, core names, BIOS expectations, and helpers.
 */
export const SYSTEM_ORDER = ["gbc", "gba", "snes", "n64"];

export const SYSTEMS = {
  gbc: {
    id: "gbc",
    shortLabel: "GBC",
    label: "Game Boy Color",
    familyLabel: "Game Boy / Game Boy Color",
    coreName: "sameboy_libretro",
    extensions: [".gb", ".gbc"],
    accent: "#c83a3a",
    defaultResolution: { width: 160, height: 144 },
    bios: {
      requirement: "optional",
      files: ["cgb_boot.bin", "dmg_boot.bin"],
      notes: "Boot ROM files are optional. Nexus Retro will use them when present."
    },
    description: "Low-power handheld support with fast boot targets and simple battery-save handling."
  },
  gba: {
    id: "gba",
    shortLabel: "GBA",
    label: "Game Boy Advance",
    familyLabel: "Game Boy Advance",
    coreName: "mgba_libretro",
    extensions: [".gba"],
    accent: "#ff5c3f",
    defaultResolution: { width: 240, height: 160 },
    bios: {
      requirement: "recommended",
      files: ["gba_bios.bin"],
      notes: "The official BIOS improves boot accuracy, timing, and compatibility."
    },
    description: "Portable 32-bit handheld mode with clean scaling and strong compatibility potential."
  },
  snes: {
    id: "snes",
    shortLabel: "SNES",
    label: "Super Nintendo",
    familyLabel: "Super Nintendo Entertainment System",
    coreName: "snes9x_libretro",
    extensions: [".sfc", ".smc"],
    accent: "#a31c1c",
    defaultResolution: { width: 256, height: 224 },
    bios: {
      requirement: "not_required",
      files: [],
      notes: "SNES emulation does not require a BIOS file for this product target."
    },
    description: "16-bit console profile tuned for reliable scaling, save states, and low-end hardware."
  },
  n64: {
    id: "n64",
    shortLabel: "N64",
    label: "Nintendo 64",
    familyLabel: "Nintendo 64",
    coreName: "mupen64plus_next_libretro",
    extensions: [".z64", ".n64", ".v64"],
    accent: "#ff8566",
    defaultResolution: { width: 320, height: 240 },
    bios: {
      requirement: "not_required",
      files: [],
      notes: "N64 does not require user BIOS placement for this release path."
    },
    description: "Higher-complexity 3D console target with a performance-first default profile."
  }
};

export function normalizeSystemId(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

export function getSystemDefinition(systemId) {
  return SYSTEMS[normalizeSystemId(systemId)] || null;
}

export function getFileExtension(filePath) {
  const value = String(filePath || "");
  const filename = value.split(/[\\/]/).pop() || value;
  const dotIndex = filename.lastIndexOf(".");
  return dotIndex >= 0 ? filename.slice(dotIndex).toLowerCase() : "";
}

export function detectSystemFromPath(filePath) {
  const extension = getFileExtension(filePath);
  return SYSTEM_ORDER.find((systemId) => SYSTEMS[systemId].extensions.includes(extension)) || null;
}

export function createSystemMap(factory) {
  return Object.fromEntries(
    SYSTEM_ORDER.map((systemId) => [systemId, factory(systemId, SYSTEMS[systemId])])
  );
}
