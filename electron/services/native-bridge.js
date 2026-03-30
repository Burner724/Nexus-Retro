import path from "node:path";
import fs from "fs-extra";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export async function loadNativeBridge(paths, logger) {
  const candidatePaths = [
    path.join(paths.appRoot, "native", "build", "Release", "helix_retro_bridge.node"),
    path.join(
      process.resourcesPath || paths.appRoot,
      "app.asar.unpacked",
      "native",
      "build",
      "Release",
      "helix_retro_bridge.node"
    ),
    path.join(
      process.resourcesPath || paths.appRoot,
      "native",
      "build",
      "Release",
      "helix_retro_bridge.node"
    )
  ];

  for (const candidatePath of candidatePaths) {
    try {
      if (!(await fs.pathExists(candidatePath))) {
        continue;
      }

      const module = require(candidatePath);
      logger.info("Loaded native bridge.", { candidatePath });
      return {
        bridge: module,
        bridgeMode: "native",
        bridgePath: candidatePath
      };
    } catch (error) {
      logger.warn("Failed to load native bridge candidate.", {
        candidatePath,
        message: error.message
      });
    }
  }

  logger.warn("Using JavaScript emulation fallback.");
  return {
    bridge: null,
    bridgeMode: "js-fallback",
    bridgePath: null
  };
}
