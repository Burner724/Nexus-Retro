import { getPlanner, resolveInference, resolveMode } from "../config.js";
import { generateJson } from "../ollama.js";
import { joinLines } from "../utils.js";

const TOOL_IDS = ["file", "search", "memory", "system", "terminal"];
const IDE_MODES = ["chat", "code", "build", "fix"];

function cleanList(values, limit = 6) {
  return Array.from(
    new Set(
      (Array.isArray(values) ? values : [])
        .map((value) => String(value || "").trim())
        .filter(Boolean)
    )
  ).slice(0, limit);
}

function normalizePlannerOutput(raw, fallbackMode) {
  const recommendedMode = IDE_MODES.includes(raw?.recommended_mode)
    ? raw.recommended_mode
    : fallbackMode;

  return {
    summary: String(
      raw?.summary || "Planner reviewed the task and prepared a focused route."
    ).trim(),
    goal: String(raw?.goal || "Deliver a safe high-confidence result.").trim(),
    taskType: String(raw?.task_type || "code").trim(),
    recommendedMode,
    steps: cleanList(raw?.steps, 6),
    focusPaths: cleanList(raw?.focus_paths, 6),
    readPaths: cleanList(raw?.read_paths, 6),
    searchTerms: cleanList(raw?.search_terms, 5),
    memoryTopics: cleanList(raw?.memory_topics, 4),
    toolRequests: cleanList(raw?.tool_requests, 5).filter((value) => TOOL_IDS.includes(value)),
    shouldWriteFiles: Boolean(raw?.should_write_files),
    shouldRunCommand: Boolean(raw?.should_run_command)
  };
}

function buildPlannerPrompt({ brain, task, action, contextSummary, memorySummary }) {
  return joinLines([
    `You are ${brain.label}, the Planner brain for Helix AI.`,
    `Personality: ${brain.personality || brain.style || "Structured, strategic, and concise."}`,
    "You work inside a premium AI IDE that feels like a standalone coding product.",
    "Your job is to understand the request, inspect the project context, and produce a clean execution plan.",
    "Do not reveal chain-of-thought. Only return a concise plan summary.",
    "Available tools: file, search, memory, system, terminal.",
    `Current IDE action: ${action}`,
    memorySummary ? `Relevant memory:\n${memorySummary}` : "",
    `Workspace context:\n${contextSummary}`,
    `User request:\n${task}`,
    'Return only JSON: {"summary":"<=26 words","goal":"<=18 words","task_type":"code|writing|debug|analysis","recommended_mode":"chat|code|build|fix","steps":["<=12 words"],"focus_paths":["relative/path"],"read_paths":["relative/path"],"search_terms":["query"],"memory_topics":["preference|project_rule|past_fix|recurring_error"],"tool_requests":["file|search|memory|system|terminal"],"should_write_files":true,"should_run_command":false}'
  ]);
}

export async function runPlannerBrain({
  task,
  action,
  contextSummary,
  memorySummary,
  config,
  flags
}) {
  const brain = getPlanner(config);
  if (!brain) {
    throw new Error("Helix AI could not find a Planner brain in config.");
  }

  const mode = resolveMode(config, flags);
  const inference = resolveInference(config, flags, mode);
  const raw = await generateJson({
    host: inference.host,
    model: brain.model,
    prompt: buildPlannerPrompt({ brain, task, action, contextSummary, memorySummary }),
    temperature: brain.temperature,
    numCtx: brain.numCtx,
    numPredict: brain.numPredict,
    requestTimeoutMs: config.ollama?.requestTimeoutMs ?? 90000
  });

  return {
    brain: {
      id: brain.id,
      label: brain.label,
      model: brain.model
    },
    mode,
    inference,
    plan: normalizePlannerOutput(raw, action === "plan" ? "code" : "build")
  };
}
