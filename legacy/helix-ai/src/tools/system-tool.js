import os from "node:os";
import si from "systeminformation";

function formatGigabytes(value) {
  return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

export async function getSystemToolSnapshot(workspaceRoot = process.cwd()) {
  const [osInfo, currentLoad, memory, cpu, filesystem] = await Promise.all([
    si.osInfo(),
    si.currentLoad(),
    si.mem(),
    si.cpu(),
    si.fsSize()
  ]);

  return {
    at: new Date().toISOString(),
    workspaceRoot,
    host: os.hostname(),
    platform: `${osInfo.distro || osInfo.platform} ${osInfo.release || ""}`.trim(),
    cpuModel: cpu.brand,
    cpuUsage: `${Math.round(currentLoad.currentLoad || 0)}%`,
    memoryUsed: formatGigabytes(memory.active || memory.used),
    memoryTotal: formatGigabytes(memory.total),
    diskUsed: formatGigabytes(
      filesystem.reduce((sum, entry) => sum + (entry.used || 0), 0)
    ),
    diskTotal: formatGigabytes(
      filesystem.reduce((sum, entry) => sum + (entry.size || 0), 0)
    ),
    uptime: `${Math.round(os.uptime() / 60)} min`,
    node: process.version,
    cpus: os.cpus().length
  };
}
