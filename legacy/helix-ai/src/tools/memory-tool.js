import {
  findRelevantMemories,
  getMemorySummary,
  listUserMemories,
  saveWorkspaceMemory
} from "../memory.js";

export function getMemoryToolSnapshot(config, { kind = "", limit = 16 } = {}) {
  return {
    summary: getMemorySummary(config),
    entries: listUserMemories(config, { kind, limit })
  };
}

export function rememberWithMemoryTool(config, payload) {
  return saveWorkspaceMemory(config, payload);
}

export function searchRelevantMemory(config, query, options = {}) {
  return findRelevantMemories(config, query, options);
}
