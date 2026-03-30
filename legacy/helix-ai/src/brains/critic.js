import { getCritic, resolveInference, resolveMode } from "../config.js";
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

function normalizeCriticOutput(raw) {
  return {
    verdict: raw?.verdict === "revise" ? "revise" : "accept",
    summary: String(raw?.summary || "Critic reviewed the implementation.").trim(),
    findings: cleanList(raw?.findings, 6),
    improvements: cleanList(raw?.improvements, 6),
    finalResponse: String(
      raw?.final_response || "Helix AI reviewed the result and prepared a final response."
    ).trim()
  };
}

function buildCriticPrompt({ brain, task, action, planner, builder, aggregatedContext }) {
  return joinLines([
    `You are ${brain.label}, the Critic brain for Helix AI.`,
    `Personality: ${brain.personality || brain.style || "Sharp, honest, and maintainability-first."}`,
    "Review the Planner and Builder outputs like a premium product reviewer.",
    "Catch bugs, weak logic, risky edits, vague naming, and poor UX.",
    "Do not reveal chain-of-thought. Summaries only.",
    `Current IDE action: ${action}`,
    `User request:\n${task}`,
    `Planner output:\n${JSON.stringify(planner)}`,
    `Builder output:\n${JSON.stringify(builder)}`,
    `Project context:\n${aggregatedContext}`,
    'Return only JSON: {"verdict":"accept|revise","summary":"<=24 words","findings":["<=16 words"],"improvements":["<=14 words"],"final_response":"<=220 words"}'
  ]);
}

export async function runCriticBrain({
  task,
  action,
  planner,
  builder,
  aggregatedContext,
  config,
  flags
}) {
  const brain = getCritic(config);
  if (!brain) {
    throw new Error("Helix AI could not find a Critic brain in config.");
  }

  const mode = resolveMode(config, flags);
  const inference = resolveInference(config, flags, mode);
  const raw = await generateJson({
    host: inference.host,
    model: brain.model,
    prompt: buildCriticPrompt({ brain, task, action, planner, builder, aggregatedContext }),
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
    review: normalizeCriticOutput(raw)
  };
}
