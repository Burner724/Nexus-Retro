import { runBuilderBrain } from "../brains/builder.js";
import { runCriticBrain } from "../brains/critic.js";
import { runPlannerBrain } from "../brains/planner.js";
import { applyWorkspaceChanges, openFileTool } from "../tools/file-tool.js";
import { searchRelevantMemory } from "../tools/memory-tool.js";
import { searchWorkspaceTool } from "../tools/search-tool.js";
import { getSystemToolSnapshot } from "../tools/system-tool.js";
import { runTerminalCommand } from "../tools/terminal-tool.js";
import {
  collectWorkspaceFiles,
  getWorkspaceSnapshot,
  listWorkspaceTree,
  resolveWorkspacePath
} from "./workspace-service.js";

function formatTreeNodes(nodes, depth = 0) {
  const lines = [];

  for (const node of nodes) {
    const prefix = `${"  ".repeat(depth)}- `;
    lines.push(`${prefix}${node.path}`);
    if (node.type === "directory" && Array.isArray(node.children) && depth < 2) {
      lines.push(...formatTreeNodes(node.children, depth + 1));
    }
  }

  return lines;
}

function formatMemoryEntries(entries) {
  return entries
    .map(
      (entry, index) =>
        `${index + 1}. [${entry.kind}] ${entry.title}: ${String(entry.content || "").slice(0, 180)}`
    )
    .join("\n");
}

function formatSearchResults(results) {
  return results
    .map((result, index) =>
      result.line
        ? `${index + 1}. ${result.path}:${result.line} ${result.excerpt}`
        : `${index + 1}. ${result.path}`
    )
    .join("\n");
}

function formatFileContexts(files) {
  return files
    .map(
      (file) =>
        `FILE: ${file.path}\nLANGUAGE: ${file.language}\nCONTENT:\n${file.content.slice(0, 8000)}`
    )
    .join("\n\n---\n\n");
}

function uniquePaths(values) {
  return Array.from(
    new Set(
      (Array.isArray(values) ? values : [])
        .map((value) => String(value || "").trim())
        .filter(Boolean)
    )
  );
}

function shouldApplyChanges(action) {
  return ["build", "fix", "improve", "refactor"].includes(action);
}

function emitStage(onStage, stage, status, summary, details = []) {
  onStage?.({
    stage,
    status,
    summary,
    details
  });
}

function emitLog(onLog, level, message) {
  onLog?.({
    level,
    message,
    timestamp: new Date().toISOString()
  });
}

async function loadContextFiles(workspaceRoot, context) {
  const wanted = uniquePaths([
    context.currentFile,
    ...(context.selectedPaths || []),
    ...(context.openFiles || []),
    ...(context.planPaths || [])
  ]).slice(0, 5);

  const files = [];

  for (const relativePath of wanted) {
    try {
      if (relativePath === context.currentFile && typeof context.draftContent === "string") {
        const absolutePath = resolveWorkspacePath(workspaceRoot, relativePath);
        files.push({
          path: relativePath,
          absolutePath,
          language: context.currentLanguage || "",
          content: context.draftContent
        });
        continue;
      }

      files.push(openFileTool(workspaceRoot, relativePath));
    } catch {
      // Ignore unreadable files during context gathering.
    }
  }

  if (files.length === 0) {
    const fallback = collectWorkspaceFiles(workspaceRoot, { maxFiles: 20 }).slice(0, 2);
    for (const relativePath of fallback) {
      try {
        files.push(openFileTool(workspaceRoot, relativePath));
      } catch {
        // Ignore fallback read failures.
      }
    }
  }

  return files;
}

export async function runIdeTask({
  task,
  action,
  context,
  config,
  flags,
  workspaceRoot,
  onStage,
  onLog,
  onTerminal
}) {
  const workspaceSnapshot = getWorkspaceSnapshot(workspaceRoot);
  const workspaceTree = listWorkspaceTree(workspaceRoot, { maxDepth: 3, maxEntries: 220 });
  const memoryHits = searchRelevantMemory(
    config,
    `${action} ${task} ${context.currentFile || ""}`.trim(),
    { limit: 6 }
  );

  const plannerContextSummary = [
    `Workspace: ${workspaceSnapshot.rootName}`,
    `Total files sampled: ${workspaceSnapshot.totalFiles}`,
    `Current file: ${context.currentFile || "none"}`,
    `Open files: ${(context.openFiles || []).slice(0, 6).join(", ") || "none"}`,
    "",
    "Workspace tree:",
    formatTreeNodes(workspaceTree).join("\n"),
    memoryHits.length ? `\nRelevant memory:\n${formatMemoryEntries(memoryHits)}` : ""
  ]
    .filter(Boolean)
    .join("\n");

  emitStage(onStage, "planning", "running", "Planner is mapping the task.");
  const planner = await runPlannerBrain({
    task,
    action,
    contextSummary: plannerContextSummary,
    memorySummary: memoryHits.length ? formatMemoryEntries(memoryHits) : "",
    config,
    flags
  });
  emitStage(onStage, "planning", "completed", planner.plan.summary, planner.plan.steps);

  emitLog(onLog, "system", `Planner chose mode ${planner.plan.recommendedMode}.`);

  const planPaths = uniquePaths([
    ...planner.plan.focusPaths,
    ...planner.plan.readPaths,
    context.currentFile
  ]);

  const contextFiles = await loadContextFiles(workspaceRoot, { ...context, planPaths });
  const searchResults =
    planner.plan.searchTerms.length > 0
      ? searchWorkspaceTool(workspaceRoot, planner.plan.searchTerms.join(" "), {
          maxResults: 18
        })
      : [];

  const systemSnapshot =
    planner.plan.toolRequests.includes("system") || action === "run-debug"
      ? await getSystemToolSnapshot(workspaceRoot)
      : null;

  const aggregatedContext = [
    `Workspace root: ${workspaceSnapshot.rootPath}`,
    `Planner goal: ${planner.plan.goal}`,
    planner.plan.steps.length ? `Planner steps:\n- ${planner.plan.steps.join("\n- ")}` : "",
    contextFiles.length ? `Context files:\n${formatFileContexts(contextFiles)}` : "",
    searchResults.length ? `Search results:\n${formatSearchResults(searchResults)}` : "",
    memoryHits.length ? `Memory matches:\n${formatMemoryEntries(memoryHits)}` : "",
    systemSnapshot
      ? `System status:\nCPU ${systemSnapshot.cpuUsage}, Memory ${systemSnapshot.memoryUsed} / ${systemSnapshot.memoryTotal}`
      : ""
  ]
    .filter(Boolean)
    .join("\n\n");

  emitStage(onStage, "building", "running", "Builder is drafting the result.");
  let builder = await runBuilderBrain({
    task,
    action,
    planner: planner.plan,
    aggregatedContext,
    config,
    flags
  });
  emitStage(
    onStage,
    "building",
    "completed",
    builder.result.summary,
    builder.result.changes.map((change) => `${change.action}: ${change.path}`)
  );

  emitStage(onStage, "reviewing", "running", "Critic is reviewing the draft.");
  let critic = await runCriticBrain({
    task,
    action,
    planner: planner.plan,
    builder: builder.result,
    aggregatedContext,
    config,
    flags
  });

  if (critic.review.verdict === "revise") {
    emitLog(onLog, "warning", "Critic requested one improvement pass.");
    builder = await runBuilderBrain({
      task,
      action,
      planner: planner.plan,
      aggregatedContext,
      revisionNotes: critic.review.improvements,
      config,
      flags
    });

    critic = await runCriticBrain({
      task,
      action,
      planner: planner.plan,
      builder: builder.result,
      aggregatedContext,
      config,
      flags
    });
  }

  emitStage(
    onStage,
    "reviewing",
    "completed",
    critic.review.summary,
    critic.review.findings
  );

  let filesChanged = [];
  if (
    shouldApplyChanges(action) &&
    critic.review.verdict === "accept" &&
    builder.result.changes.length
  ) {
    filesChanged = applyWorkspaceChanges(workspaceRoot, builder.result.changes);
    for (const file of filesChanged) {
      emitLog(onLog, "system", `Applied ${file.action} to ${file.path}.`);
    }
  }

  let commandResult = null;
  if (action === "run-debug") {
    const command =
      String(context.commandText || "").trim() || builder.result.command?.command || "";

    if (command) {
      commandResult = await runTerminalCommand(
        {
          workspaceRoot,
          command
        },
        {
          onStart: (payload) =>
            emitLog(onLog, "system", `Running command ${payload.commandId}.`),
          onOutput: (payload) =>
            onTerminal?.({
              ...payload,
              timestamp: new Date().toISOString()
            }),
          onExit: (payload) =>
            emitLog(
              onLog,
              payload.failed ? "error" : "system",
              `Command exited with ${payload.code}.`
            )
        }
      );
    }
  }

  const finalSummary = critic.review.finalResponse || builder.result.response;
  emitStage(onStage, "final", "completed", finalSummary, filesChanged.map((file) => file.path));

  return {
    action,
    task,
    planner: planner.plan,
    builder: builder.result,
    critic: critic.review,
    filesChanged,
    commandResult,
    memoryHits,
    searchResults,
    systemSnapshot,
    finalSummary
  };
}
