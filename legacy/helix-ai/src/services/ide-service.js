import fs from "node:fs";
import path from "node:path";
import { getBrains, getContenders, getJudge } from "../config.js";
import { buildScoreboardSnapshot, loadScoreboard } from "../scoreboard.js";
import { getMemoryToolSnapshot, rememberWithMemoryTool } from "../tools/memory-tool.js";
import { searchWorkspaceTool } from "../tools/search-tool.js";
import { getSystemToolSnapshot } from "../tools/system-tool.js";
import {
  getRunningTerminalCommands,
  runTerminalCommand,
  stopTerminalCommand
} from "../tools/terminal-tool.js";
import {
  applyWorkspaceChanges,
  listFilesTool,
  openFileTool,
  saveFileTool
} from "../tools/file-tool.js";
import {
  findInitialWorkspaceFile,
  getWorkspaceSnapshot,
  resolveWorkspaceRoot
} from "./workspace-service.js";
import { runIdeTask } from "./ide-orchestrator.js";

function mapIdeBrainRole(role) {
  if (role === "planner" || role === "builder" || role === "critic") {
    return role;
  }

  if (role === "judge") {
    return "critic";
  }

  return role === "contender" ? "builder" : role || "builder";
}

function buildBrainCard(brain, role) {
  return {
    id: brain.id,
    label: brain.label,
    model: brain.model,
    role,
    persona: brain.personality || brain.style || ""
  };
}

export async function buildIdeBootstrap({ config, workspaceRoot }) {
  const root = resolveWorkspaceRoot(workspaceRoot);
  const memory = getMemoryToolSnapshot(config, { limit: 10 });
  const scoreboard = buildScoreboardSnapshot(loadScoreboard(config));
  const startup = config.startup || {};
  const inference = config.inference || {};
  const hasPackageManifest = fs.existsSync(path.join(root, "package.json"));
  const preferredCommand = hasPackageManifest
    ? "npm run build:ui"
    : process.platform === "win32"
      ? "Get-ChildItem ."
      : "ls";
  const ideBrains = getBrains(config).map((brain) => buildBrainCard(brain, mapIdeBrainRole(brain.role)));
  const judge = getJudge(config);
  const chatBrains = [
    ...getContenders(config).map((brain) => buildBrainCard(brain, "contender")),
    judge ? buildBrainCard(judge, "judge") : null
  ].filter(Boolean);

  return {
    projectName: config.projectName || "Helix AI",
    workspace: getWorkspaceSnapshot(root),
    initialFile: findInitialWorkspaceFile(root),
    brains: ideBrains,
    ideBrains,
    chatBrains,
    scoreboard,
    actions: [
      "plan",
      "build",
      "fix",
      "improve",
      "explain",
      "refactor",
      "run-debug"
    ],
    memoryEntries: memory.entries,
    memorySummary: memory.summary,
    system: null,
    introDurationMs: Number(startup.introDurationMs ?? 0),
    hasPackageManifest,
    preferredCommand,
    runtime: {
      online: startup.startOnline ?? true,
      execute: startup.startExecute ?? false,
      mode: startup.startMode ?? config.defaultMode ?? "local",
      remoteHost: process.env[inference.remoteHostEnv || "HELIX_REMOTE_OLLAMA_HOST"] || inference.defaultRemoteHost || ""
    }
  };
}

export function listWorkspaceForIde({ workspaceRoot, depth = 4 }) {
  return listFilesTool(workspaceRoot, { maxDepth: depth, maxEntries: 500 });
}

export function openWorkspaceFileForIde({ workspaceRoot, relativePath }) {
  return openFileTool(workspaceRoot, relativePath);
}

export function saveWorkspaceFileForIde({ workspaceRoot, relativePath, content }) {
  return saveFileTool(workspaceRoot, relativePath, content);
}

export function applyWorkspaceChangesForIde({ workspaceRoot, changes }) {
  return applyWorkspaceChanges(workspaceRoot, changes);
}

export function searchWorkspaceForIde({ workspaceRoot, query }) {
  return searchWorkspaceTool(workspaceRoot, query);
}

export function getIdeMemory({ config, kind = "", limit = 16 }) {
  return getMemoryToolSnapshot(config, { kind, limit }).entries;
}

export function saveIdeMemory({ config, payload }) {
  return rememberWithMemoryTool(config, payload);
}

export async function getIdeSystem({ workspaceRoot }) {
  return getSystemToolSnapshot(workspaceRoot);
}

export async function runIdeCommand({ workspaceRoot, command }, handlers) {
  return runTerminalCommand({ workspaceRoot, command }, handlers);
}

export function stopIdeCommand({ commandId }) {
  return stopTerminalCommand(commandId);
}

export function getIdeRunningCommands() {
  return getRunningTerminalCommands();
}

export async function runIdeAction(payload, handlers) {
  return runIdeTask({
    ...payload,
    ...handlers
  });
}
