import path from "node:path";
import fs from "fs-extra";

export async function ensureJsonFile(filePath, fallbackValue) {
  await fs.ensureDir(path.dirname(filePath));
  if (!(await fs.pathExists(filePath))) {
    await fs.writeJson(filePath, fallbackValue, { spaces: 2 });
  }
}

export async function readJson(filePath, fallbackValue) {
  try {
    if (!(await fs.pathExists(filePath))) {
      return structuredClone(fallbackValue);
    }

    return await fs.readJson(filePath);
  } catch {
    return structuredClone(fallbackValue);
  }
}

export async function writeJson(filePath, value) {
  await fs.ensureDir(path.dirname(filePath));
  await fs.writeJson(filePath, value, { spaces: 2 });
  return value;
}

export function mergeDeep(baseValue, patchValue) {
  if (Array.isArray(baseValue)) {
    return Array.isArray(patchValue) ? [...patchValue] : [...baseValue];
  }

  if (
    baseValue &&
    typeof baseValue === "object" &&
    patchValue &&
    typeof patchValue === "object" &&
    !Array.isArray(patchValue)
  ) {
    const output = { ...baseValue };
    for (const [key, value] of Object.entries(patchValue)) {
      output[key] =
        key in baseValue ? mergeDeep(baseValue[key], value) : structuredClone(value);
    }
    return output;
  }

  return patchValue === undefined ? structuredClone(baseValue) : structuredClone(patchValue);
}
