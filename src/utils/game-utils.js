export function cleanTitleFromFilename(filename) {
  const source = String(filename || "");
  const basename = source.split(/[\\/]/).pop() || source;
  const dotIndex = basename.lastIndexOf(".");
  const base = dotIndex >= 0 ? basename.slice(0, dotIndex) : basename;

  return (
    base
      .replace(/[_\.]+/g, " ")
      .replace(/\([^)]*\)/g, " ")
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\b(v\d+(\.\d+)*)\b/gi, " ")
      .replace(/\b(usa|europe|japan|world|beta|proto|prototype|rev\s?[a-z0-9]+)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim() || base
  );
}

export function createGameId(system, romPath) {
  const input = `${system}:${String(romPath || "").toLowerCase()}`;
  let hash = 2166136261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return Math.abs(hash >>> 0).toString(16).padStart(8, "0");
}

export function normalizeAbsolutePath(filePath) {
  return String(filePath || "").replace(/\//g, "\\").toLowerCase();
}
