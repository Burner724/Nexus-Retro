import fs from "node:fs";
import path from "node:path";
import { analyzeImage } from "./ollama.js";
import { rememberVisionObservation } from "./memory.js";
import { truncateText } from "./utils.js";

function resolveVisionHost(config) {
  const vision = config.vision || {};
  const remoteHostEnv = config.inference?.remoteHostEnv || "HELIX_REMOTE_OLLAMA_HOST";

  if (vision.hostEnv && process.env[vision.hostEnv]) {
    return process.env[vision.hostEnv];
  }

  if (vision.preferRemote !== false && process.env[remoteHostEnv]) {
    return process.env[remoteHostEnv];
  }

  return vision.defaultHost || config.ollama.host;
}

export async function runVisionIngest(config, imagePath) {
  const vision = config.vision || {};
  if (vision.enabled === false || !vision.model) {
    throw new Error(
      "Vision is not configured yet. Set vision.model in helix.user.json or helix.config.json."
    );
  }

  const resolvedPath = path.resolve(process.cwd(), imagePath);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Image not found: ${resolvedPath}`);
  }

  const host = resolveVisionHost(config);
  const prompt =
    vision.prompt ||
    "Describe the image, extract any readable text, and summarize anything Helix should remember.";

  const summary = truncateText(
    await analyzeImage({
      host,
      model: vision.model,
      imagePath: resolvedPath,
      prompt,
      temperature: vision.temperature ?? 0.2,
      numCtx: vision.numCtx ?? 4096,
      numPredict: vision.numPredict ?? 300,
      requestTimeoutMs: vision.requestTimeoutMs ?? config.ollama?.requestTimeoutMs ?? 90000
    }),
    2200
  );

  const stored = rememberVisionObservation(config, {
    imagePath: resolvedPath,
    summary
  });

  return {
    imagePath: resolvedPath,
    host,
    model: vision.model,
    summary,
    stored
  };
}
