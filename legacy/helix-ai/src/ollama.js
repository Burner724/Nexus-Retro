import fs from "node:fs";
import { readJson } from "./utils.js";

function endpoint(host, path) {
  return `${String(host).replace(/\/+$/, "")}${path}`;
}

function resolveTimeoutMs(requestTimeoutMs) {
  const envValue = Number(process.env.HELIX_OLLAMA_TIMEOUT_MS || 0);
  if (Number.isFinite(requestTimeoutMs) && requestTimeoutMs > 0) {
    return requestTimeoutMs;
  }

  if (Number.isFinite(envValue) && envValue > 0) {
    return envValue;
  }

  return 90000;
}

async function fetchWithTimeout(url, options = {}, requestTimeoutMs) {
  const timeoutMs = resolveTimeoutMs(requestTimeoutMs);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`Ollama request timed out after ${timeoutMs} ms.`);
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function listModels(host, requestTimeoutMs) {
  const response = await fetchWithTimeout(endpoint(host, "/api/tags"), {}, requestTimeoutMs);

  if (!response.ok) {
    throw new Error(`Ollama tags request failed with status ${response.status}`);
  }

  const data = await response.json();
  return (data.models || []).map((model) => model.name);
}

export async function generateText({
  host,
  model,
  prompt,
  temperature,
  numCtx,
  numPredict,
  images = [],
  format,
  requestTimeoutMs
}) {
  const body = {
    model,
    prompt,
    stream: false,
    keep_alive: 0,
    images,
    options: {
      temperature,
      num_ctx: numCtx ?? 2048,
      num_predict: numPredict ?? 400
    }
  };

  if (format) {
    body.format = format;
  }

  const response = await fetchWithTimeout(
    endpoint(host, "/api/generate"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    },
    requestTimeoutMs
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Ollama generate request failed with status ${response.status}: ${errorText}`
    );
  }

  const data = await response.json();
  return data.response;
}

export async function generateJson({
  host,
  model,
  prompt,
  temperature,
  numCtx,
  numPredict,
  requestTimeoutMs
}) {
  const text = await generateText({
    host,
    model,
    prompt,
    temperature,
    numCtx,
    numPredict,
    format: "json",
    requestTimeoutMs
  });

  return readJson(text);
}

export async function analyzeImage({
  host,
  model,
  imagePath,
  prompt,
  temperature,
  numCtx,
  numPredict,
  requestTimeoutMs
}) {
  const image = fs.readFileSync(imagePath).toString("base64");
  return generateText({
    host,
    model,
    prompt,
    temperature,
    numCtx,
    numPredict,
    images: [image],
    requestTimeoutMs
  });
}
