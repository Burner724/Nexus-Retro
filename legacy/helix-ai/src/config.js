import fs from "node:fs";
import path from "node:path";

const CONFIG_FILE = "helix.config.json";
const USER_CONFIG_FILE = "helix.user.json";

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function deepMerge(base, override) {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return override;
  }

  const merged = { ...base };

  for (const [key, value] of Object.entries(override)) {
    if (isPlainObject(value) && isPlainObject(base[key])) {
      merged[key] = deepMerge(base[key], value);
      continue;
    }

    merged[key] = value;
  }

  return merged;
}

export function loadConfig() {
  const configPath = path.resolve(process.cwd(), CONFIG_FILE);
  const userConfigPath = path.resolve(process.cwd(), USER_CONFIG_FILE);

  if (!fs.existsSync(configPath)) {
    throw new Error(`Missing ${CONFIG_FILE} in ${process.cwd()}`);
  }

  const baseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));

  if (!fs.existsSync(userConfigPath)) {
    return baseConfig;
  }

  const userConfig = JSON.parse(fs.readFileSync(userConfigPath, "utf8"));
  return deepMerge(baseConfig, userConfig);
}

export function getBrains(config) {
  return Object.values(config.brains || {});
}

export function getContenders(config) {
  return getBrains(config).filter(
    (brain) =>
      brain.role === "contender" || brain.role === "planner" || brain.role === "builder"
  );
}

export function getJudge(config) {
  return getBrains(config).find((brain) => brain.role === "judge" || brain.role === "critic");
}

export function getPlanner(config) {
  return (
    getBrains(config).find((brain) => brain.role === "planner") ||
    getContenders(config)[0] ||
    null
  );
}

export function getBuilder(config) {
  const planner = getPlanner(config);
  return (
    getBrains(config).find((brain) => brain.role === "builder") ||
    getContenders(config).find((brain) => brain.id !== planner?.id) ||
    null
  );
}

export function getCritic(config) {
  return (
    getBrains(config).find((brain) => brain.role === "critic") ||
    getJudge(config) ||
    null
  );
}

export function resolveMode(config, flags) {
  const explicitMode = flags.mode || null;
  const mode = explicitMode || config.defaultMode || "local";

  if (flags.online && config.routing?.forceVpsWhenOnline) {
    return "vps";
  }

  return mode;
}

export function resolveInference(config, flags, mode) {
  const inference = config.inference || {};
  const remoteHostEnv = inference.remoteHostEnv || "HELIX_REMOTE_OLLAMA_HOST";
  const shouldUseRemote =
    mode === "vps" || (flags.online && inference.preferRemoteWhenOnline !== false);

  if (shouldUseRemote) {
    const remoteHost = process.env[remoteHostEnv] || inference.defaultRemoteHost;
    if (!remoteHost) {
      throw new Error(
        `Missing ${remoteHostEnv}. Start the VPS Ollama tunnel or point that env var at the VPS Ollama host.`
      );
    }

    enforceRemoteInferenceSecurity(config, remoteHost);

    return {
      target: "vps",
      host: remoteHost
    };
  }

  return {
    target: "local",
    host: config.ollama.host
  };
}

function enforceRemoteInferenceSecurity(config, remoteHost) {
  if (config.security?.requireEncryptedRemoteInference === false) {
    return;
  }

  let parsed;
  try {
    parsed = new URL(remoteHost);
  } catch {
    throw new Error(
      `Remote inference host "${remoteHost}" is invalid. Use an HTTPS URL or a localhost SSH tunnel.`
    );
  }

  if (parsed.protocol === "https:") {
    return;
  }

  const allowedTunnelHosts = new Set(
    (config.security?.allowedTunnelHosts || ["127.0.0.1", "localhost"]).map((value) =>
      String(value).toLowerCase()
    )
  );

  if (parsed.protocol === "http:" && allowedTunnelHosts.has(parsed.hostname.toLowerCase())) {
    return;
  }

  throw new Error(
    `Remote inference must use HTTPS or a localhost SSH tunnel. Current host: ${remoteHost}`
  );
}
