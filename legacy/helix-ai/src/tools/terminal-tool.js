import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { execa } from "execa";

const runningCommands = new Map();

const BLOCKED_PATTERNS = [
  {
    pattern: /\bgit\s+reset\s+--hard\b/i,
    message: "Hard resets are blocked in the IDE."
  },
  {
    pattern: /\brm\s+-rf\b/i,
    message: "Recursive delete commands are blocked in the IDE."
  },
  {
    pattern: /\bRemove-Item\b[\s\S]*-Recurse/i,
    message: "Recursive delete commands are blocked in the IDE."
  },
  {
    pattern: /\b(del|erase)\b\s+\/[sq]/i,
    message: "Recursive delete commands are blocked in the IDE."
  },
  {
    pattern: /\bformat\b/i,
    message: "Disk formatting is blocked in the IDE."
  },
  {
    pattern: /\bshutdown\b/i,
    message: "System shutdown commands are blocked in the IDE."
  }
];

function assertSafeCommand(command) {
  const trimmed = String(command || "").trim();
  if (!trimmed) {
    throw new Error("Enter a command to run.");
  }

  for (const rule of BLOCKED_PATTERNS) {
    if (rule.pattern.test(trimmed)) {
      throw new Error(rule.message);
    }
  }

  return trimmed;
}

function shellDescriptor(command) {
  if (process.platform === "win32") {
    return {
      shell: "powershell.exe",
      args: ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command]
    };
  }

  return {
    shell: "bash",
    args: ["-lc", command]
  };
}

function isPackageManagerCommand(command) {
  return /^(npm|pnpm|yarn|bun)(\s|$)/i.test(String(command || "").trim());
}

function assertWorkspaceCommandAvailable(workspaceRoot, command) {
  const safeCommand = String(command || "").trim();

  if (!isPackageManagerCommand(safeCommand)) {
    return;
  }

  const packageManifestPath = path.join(workspaceRoot, "package.json");
  if (!fs.existsSync(packageManifestPath)) {
    throw new Error(
      "This desktop runtime does not include a package.json, so package-manager scripts cannot run here. Use PowerShell commands like `Get-ChildItem .` or run Helix actions instead."
    );
  }
}

export async function runTerminalCommand(
  { workspaceRoot, command, timeoutMs = 120000 },
  { onStart, onOutput, onExit } = {}
) {
  const safeCommand = assertSafeCommand(command);
  assertWorkspaceCommandAvailable(workspaceRoot, safeCommand);
  const commandId = randomUUID();
  const { shell, args } = shellDescriptor(safeCommand);
  const child = execa(shell, args, {
    cwd: workspaceRoot,
    all: true,
    reject: false,
    windowsHide: true,
    timeout: timeoutMs
  });

  runningCommands.set(commandId, child);
  onStart?.({ commandId, command: safeCommand });

  child.all?.on("data", (chunk) => {
    onOutput?.({ commandId, text: chunk.toString() });
  });

  try {
    const result = await child;
    const payload = {
      commandId,
      command: safeCommand,
      code: result.exitCode ?? 0,
      stdout: result.stdout || "",
      stderr: result.stderr || "",
      failed: (result.exitCode ?? 0) !== 0
    };
    onExit?.(payload);
    return payload;
  } finally {
    runningCommands.delete(commandId);
  }
}

export function stopTerminalCommand(commandId) {
  const child = runningCommands.get(commandId);
  if (!child) {
    return false;
  }

  child.kill("SIGTERM");
  runningCommands.delete(commandId);
  return true;
}

export function getRunningTerminalCommands() {
  return Array.from(runningCommands.keys());
}
