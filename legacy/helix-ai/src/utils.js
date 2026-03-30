export function readJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("Model did not return valid JSON.");
    }

    return JSON.parse(match[0]);
  }
}

export function clampNumber(value, min, max, fallback = min) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, parsed));
}

export function nowIso() {
  return new Date().toISOString();
}

export function joinLines(lines) {
  return lines.filter(Boolean).join("\n");
}

export function expandHome(input) {
  if (!input) {
    return input;
  }

  if (input.startsWith("~/") || input.startsWith("~\\")) {
    const home = process.env.USERPROFILE || process.env.HOME || "";
    return `${home}${input.slice(1)}`;
  }

  return input;
}

export function summarizeOutput(text, maxLength = 800) {
  if (!text) {
    return "";
  }

  if (text.length <= maxLength) {
    return text.trim();
  }

  return `${text.slice(0, maxLength).trim()}\n... [truncated]`;
}

export function truncateText(text, maxLength = 240) {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  if (!value) {
    return "";
  }

  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

export function uniqueBy(items, getKey) {
  const seen = new Set();
  const result = [];

  for (const item of items) {
    const key = getKey(item);
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(item);
  }

  return result;
}
