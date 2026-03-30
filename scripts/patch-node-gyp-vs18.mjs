// Keeps node-gyp compatible with Visual Studio 18 until upstream adds support.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const targetPath = path.join(projectRoot, "node_modules", "node-gyp", "lib", "find-visualstudio.js");

if (!fs.existsSync(targetPath)) {
  process.exit(0);
}

const source = fs.readFileSync(targetPath, "utf8");
const marker = "if (ret.versionMajor === 18) {";

if (source.includes(marker)) {
  console.log("node-gyp VS18 compatibility patch already present.");
  process.exit(0);
}

const original = [
  "    if (ret.versionMajor === 17) {",
  "      ret.versionYear = 2022",
  "      return ret",
  "    }"
].join("\n");

const replacement = [
  "    if (ret.versionMajor === 17) {",
  "      ret.versionYear = 2022",
  "      return ret",
  "    }",
  "    // Visual Studio 18 keeps the MSVC 14.x / v143 toolset model that node-gyp",
  "    // already supports for VS2022, so treat it as compatible on this machine.",
  "    if (ret.versionMajor === 18) {",
  "      ret.versionYear = 2022",
  "      return ret",
  "    }"
].join("\n");

if (!source.includes(original)) {
  console.warn("node-gyp VS18 compatibility patch could not be applied automatically.");
  process.exit(0);
}

fs.writeFileSync(targetPath, source.replace(original, replacement), "utf8");
console.log("Applied node-gyp VS18 compatibility patch.");
