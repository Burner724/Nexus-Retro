import {
  getWorkspaceSnapshot,
  listWorkspaceTree,
  readWorkspaceFile,
  writeWorkspaceFile
} from "../services/workspace-service.js";

function normalizeChange(change) {
  if (!change?.path || typeof change.path !== "string") {
    return null;
  }

  return {
    path: change.path.replace(/^\.?[\\/]+/, "").trim(),
    action: change.action === "create" ? "create" : "update",
    reason: String(change.reason || "Updated by Helix AI.").trim(),
    content: String(change.content ?? "")
  };
}

export function listFilesTool(workspaceRoot, options = {}) {
  return {
    tree: listWorkspaceTree(workspaceRoot, options),
    snapshot: getWorkspaceSnapshot(workspaceRoot)
  };
}

export function openFileTool(workspaceRoot, relativePath, options = {}) {
  return readWorkspaceFile(workspaceRoot, relativePath, options);
}

export function saveFileTool(workspaceRoot, relativePath, content) {
  return writeWorkspaceFile(workspaceRoot, relativePath, content);
}

export function applyWorkspaceChanges(workspaceRoot, changes = []) {
  const applied = [];

  for (const rawChange of changes.slice(0, 6)) {
    const change = normalizeChange(rawChange);
    if (!change) continue;

    const result = writeWorkspaceFile(workspaceRoot, change.path, change.content);
    applied.push({
      ...result,
      action: change.action,
      reason: change.reason
    });
  }

  return applied;
}
