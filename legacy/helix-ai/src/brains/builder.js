import { getBuilder, resolveInference, resolveMode } from "../config.js";
import { generateJson } from "../ollama.js";
import { joinLines } from "../utils.js";

function cleanList(values, limit = 6) {
  return Array.from(
    new Set(
      (Array.isArray(values) ? values : [])
        .map((value) => String(value || "").trim())
        .filter(Boolean)
    )
  ).slice(0, limit);
}

function normalizeChanges(rawChanges) {
  return (Array.isArray(rawChanges) ? rawChanges : [])
    .slice(0, 6)
    .map((change) => ({
      path: String(change?.path || "").trim(),
      action: change?.action === "create" ? "create" : "update",
      reason: String(change?.reason || "Updated by Builder.").trim(),
      content: typeof change?.content === "string" ? change.content : ""
    }))
    .filter((change) => change.path && change.content);
}

function normalizeCommand(rawCommand) {
  if (!rawCommand?.command) {
    return null;
  }

  return {
    command: String(rawCommand.command).trim(),
    reason: String(rawCommand.reason || "Builder suggested a workspace command.").trim(),
    runInTerminal: Boolean(rawCommand.run_in_terminal)
  };
}

function buildBuilderPrompt({
  brain,
  task,
  action,
  planner,
  aggregatedContext,
  revisionNotes
}) {
  return joinLines([
    `You are ${brain.label}, the Builder brain for Helix AI.`,
    `Personality: ${brain.personality || brain.style || "Practical, hands-on, and implementation-focused."}`,
    "You are working inside a premium AI IDE for coding, writing, and execution.",
    "Use the Planner route and project context to produce a strong implementation.",
    "Do not reveal chain-of-thought. Return only concise summaries and concrete outputs.",
    `Current IDE action: ${action}`,
    `Planner summary: ${planner.summary}`,
    planner.steps?.length ? `Planner steps:\n- ${planner.steps.join("\n- ")}` : "",
    revisionNotes ? `Critic improvements to apply:\n- ${revisionNotes.join("\n- ")}` : "",
    `Project context:\n${aggregatedContext}`,
    `User request:\n${task}`,
    'Return only JSON: {"summary":"<=26 words","implementation_notes":["<=14 words"],"changes":[{"path":"relative/path","action":"create|update","reason":"<=14 words","content":"full file content"}],"command":{"command":"","reason":"<=14 words","run_in_terminal":false},"response":"<=220 words"}'
  ]);
}

export async function runBuilderBrain({
  task,
  action,
  planner,
  aggregatedContext,
  revisionNotes,
  config,
  flags
}) {
  const brain = getBuilder(config);
  if (!brain) {
    throw new Error("Helix AI could not find a Builder brain in config.");
  }

  const mode = resolveMode(config, flags);
  const inference = resolveInference(config, flags, mode);
  const raw = await generateJson({
    host: inference.host,
    model: brain.model,
    prompt: buildBuilderPrompt({
      brain,
      task,
      action,
      planner,
      aggregatedContext,
      revisionNotes
    }),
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
    result: {
      summary: String(raw?.summary || "Builder produced an implementation draft.").trim(),
      implementationNotes: cleanList(raw?.implementation_notes, 6),
      changes: normalizeChanges(raw?.changes),
      command: normalizeCommand(raw?.command),
      response: String(raw?.response || "Builder finished the requested work.").trim()
    }
  };
}
