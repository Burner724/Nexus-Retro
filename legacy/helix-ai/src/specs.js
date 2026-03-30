import os from "node:os";
import { executeVpsCommand } from "./executor.js";

let cpuSnapshot = null;

function timestamp() {
  return new Date().toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function formatPercent(value) {
  return `${Math.max(0, Math.min(100, Math.round(value)))}%`;
}

function formatGb(bytes) {
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function formatMb(value) {
  return `${Number(value).toFixed(0)} MB`;
}

function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours || days) parts.push(`${hours}h`);
  parts.push(`${minutes}m`);
  return parts.join(" ");
}

function snapshotCpuTimes() {
  let idle = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    idle += cpu.times.idle;
    total += Object.values(cpu.times).reduce((sum, value) => sum + value, 0);
  }
  return { idle, total };
}

function sampleCpuUsage() {
  const current = snapshotCpuTimes();
  if (!cpuSnapshot) {
    cpuSnapshot = current;
    return 0;
  }

  const idleDelta = current.idle - cpuSnapshot.idle;
  const totalDelta = current.total - cpuSnapshot.total;
  cpuSnapshot = current;

  if (totalDelta <= 0) return 0;
  return ((totalDelta - idleDelta) / totalDelta) * 100;
}

function parseVpsSpecs(output) {
  const lines = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const host = lines[0] || "Unknown host";
  const platform = lines[1] || "Unknown kernel";
  const cores = lines[2] || "Unknown";
  const cpuModel = lines[3] || "Unknown CPU";
  const memLine = lines.find((line) => line.startsWith("Mem:"));
  const diskLine = lines.find((line) => line.startsWith("/"));
  const uptime = lines.at(-1) || "Unknown uptime";

  const memParts = memLine ? memLine.split(/\s+/) : [];
  const diskParts = diskLine ? diskLine.split(/\s+/) : [];

  return {
    available: true,
    host,
    platform,
    cpuModel,
    cores,
    memoryUsed: memParts[2] ? formatMb(memParts[2]) : "Unknown",
    memoryTotal: memParts[1] ? formatMb(memParts[1]) : "Unknown",
    diskUsed: diskParts[2] ? formatMb(diskParts[2]) : "Unknown",
    diskTotal: diskParts[1] ? formatMb(diskParts[1]) : "Unknown",
    uptime
  };
}

export async function collectLocalSpecs() {
  const cpus = os.cpus();
  const total = os.totalmem();
  const free = os.freemem();

  return {
    available: true,
    host: os.hostname(),
    platform: `${os.type()} ${os.release()}`,
    cpuModel: cpus[0]?.model || "Unknown CPU",
    cores: String(cpus.length || 0),
    cpuUsage: formatPercent(sampleCpuUsage()),
    memoryUsed: formatGb(total - free),
    memoryTotal: formatGb(total),
    uptime: formatUptime(os.uptime()),
    user: (() => {
      try {
        return os.userInfo().username;
      } catch {
        return "Unknown";
      }
    })()
  };
}

export async function collectVpsSpecs(config, executeCommand = executeVpsCommand) {
  const vps = config.execution?.vps || {};
  const host = process.env[vps.hostEnv || "HELIX_VPS_HOST"];
  const user = process.env[vps.userEnv || "HELIX_VPS_USER"];
  const keyPath = process.env[vps.keyPathEnv || "HELIX_VPS_KEY_PATH"];

  if (!host || !user || !keyPath) {
    return {
      available: false,
      reason: "Set HELIX_VPS_HOST, HELIX_VPS_USER, and HELIX_VPS_KEY_PATH to load VPS specs."
    };
  }

  const specConfig = {
    ...config,
    execution: {
      ...config.execution,
      timeoutMs: 8000
    }
  };

  try {
    const command =
      "hostname; uname -sr; nproc; awk -F: '/model name/{gsub(/^ /,\"\",$2); print $2; exit}' /proc/cpuinfo; free -m; df -Pm /; uptime -p";
    const result = await executeCommand(command, specConfig);

    if (result.code !== 0) {
      throw new Error(result.stderr || `SSH exited with code ${result.code}.`);
    }

    return parseVpsSpecs(result.stdout);
  } catch (error) {
    return {
      available: false,
      reason: error.message
    };
  }
}

export async function getSpecsSnapshot(config, executeCommand = executeVpsCommand) {
  return {
    at: timestamp(),
    local: await collectLocalSpecs(),
    vps: await collectVpsSpecs(config, executeCommand)
  };
}
