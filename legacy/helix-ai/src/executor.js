import { spawn } from "node:child_process";
import { expandHome, summarizeOutput } from "./utils.js";

function runProcess(command, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true
    });

    let stdout = "";
    let stderr = "";
    let completed = false;

    const timer = setTimeout(() => {
      if (!completed) {
        child.kill();
        reject(new Error(`Command timed out after ${timeoutMs} ms.`));
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      completed = true;
      resolve({
        code,
        stdout,
        stderr
      });
    });
  });
}

export async function executeLocalPowerShell(command, config) {
  if (!config.execution?.allowLocalPowerShell) {
    throw new Error("Local PowerShell execution is disabled in helix.config.json.");
  }

  const result = await runProcess(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command],
    config.execution?.timeoutMs ?? 120000
  );

  return {
    target: "local",
    command,
    ...result,
    stdout: summarizeOutput(result.stdout),
    stderr: summarizeOutput(result.stderr)
  };
}

export async function executeVpsCommand(command, config) {
  if (!config.execution?.allowVpsSsh) {
    throw new Error("VPS SSH execution is disabled in helix.config.json.");
  }

  const vps = config.execution?.vps || {};
  const host = process.env[vps.hostEnv || "HELIX_VPS_HOST"];
  const port =
    process.env[vps.portEnv || "HELIX_VPS_PORT"] || String(vps.defaultPort || 2222);
  const user = process.env[vps.userEnv || "HELIX_VPS_USER"];
  const keyPath = expandHome(process.env[vps.keyPathEnv || "HELIX_VPS_KEY_PATH"] || "");
  const password = process.env[vps.passwordEnv || "HELIX_VPS_PASSWORD"];

  if (!host || !user) {
    throw new Error("Missing VPS env vars. Set host and user before using run-vps.");
  }

  if (!keyPath) {
    if (password) {
      throw new Error(
        "Password-only SSH is not supported in this dependency-light build. Configure HELIX_VPS_KEY_PATH for non-interactive SSH."
      );
    }

    throw new Error("Missing HELIX_VPS_KEY_PATH for VPS execution.");
  }

  const args = [
    "-o",
    "BatchMode=yes",
    "-o",
    "ConnectTimeout=15",
    "-o",
    "ServerAliveInterval=30",
    "-o",
    "ServerAliveCountMax=3"
  ];

  if (vps.strictHostKeyChecking === false) {
    args.push("-o", "StrictHostKeyChecking=no");
  }

  args.push("-p", String(port), "-i", keyPath, `${user}@${host}`, command);

  const result = await runProcess("ssh.exe", args, config.execution?.timeoutMs ?? 120000);

  return {
    target: "vps",
    command,
    ...result,
    stdout: summarizeOutput(result.stdout),
    stderr: summarizeOutput(result.stderr)
  };
}
