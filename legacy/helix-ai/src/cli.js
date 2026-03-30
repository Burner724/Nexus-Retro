#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { loadConfig } from "./config.js";
import { executeLocalPowerShell, executeVpsCommand } from "./executor.js";
import {
  getMemorySummary,
  rememberUserFile,
  rememberUserNote,
  renderMemorySummary
} from "./memory.js";
import { listModels } from "./ollama.js";
import { runTask } from "./orchestrator.js";
import { rememberVscodeSnapshot } from "./personal.js";
import { syncPublicKnowledge } from "./publicKnowledge.js";
import { loadScoreboard, renderLeaderboard } from "./scoreboard.js";
import { runVisionIngest } from "./vision.js";

function printHelp() {
  console.log(`Helix AI

Usage:
  helix.cmd check
  helix.cmd score
  helix.cmd memory
  helix.cmd sync "topic"
  helix.cmd learn-note "something you want Helix to remember"
  helix.cmd learn-file "path\\to\\file.txt"
  helix.cmd learn-vscode-snapshot "path\\to\\snapshot.json"
  helix.cmd vision "path\\to\\image.png"
  helix.cmd ask [--execute] [--online|--offline] [--mode local|vps] "your task"
  helix.cmd run-local "PowerShell command"
  helix.cmd run-vps "bash command"
  connect-vps-ollama.cmd
  setup-vps-ollama.cmd
`);
}

function parseFlags(args) {
  const flags = {
    execute: false,
    online: false,
    mode: null,
    rest: []
  };

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];

    if (token === "--execute") {
      flags.execute = true;
      continue;
    }

    if (token === "--online") {
      flags.online = true;
      continue;
    }

    if (token === "--offline") {
      flags.online = false;
      continue;
    }

    if (token === "--mode") {
      flags.mode = args[index + 1] || null;
      index += 1;
      continue;
    }

    flags.rest.push(token);
  }

  return flags;
}

async function runCheck(config) {
  console.log(`Project: ${config.projectName}`);
  console.log(`Default mode: ${config.defaultMode}`);
  console.log(`Local Ollama host: ${config.ollama.host}`);

  try {
    const installed = await listModels(
      config.ollama.host,
      config.ollama?.requestTimeoutMs ?? 90000
    );
    console.log("Local models:");

    for (const model of installed) {
      console.log(`- ${model}`);
    }

    console.log("");
    console.log("Configured brains on local host:");

    for (const brain of Object.values(config.brains)) {
      const present = installed.includes(brain.model) ? "ready" : "missing";
      console.log(`- ${brain.label} -> ${brain.model} (${present})`);
    }

    if (config.vision?.model) {
      const present = installed.includes(config.vision.model) ? "ready" : "missing";
      console.log(`- Vision -> ${config.vision.model} (${present})`);
    }
  } catch (error) {
    console.log(`Local models: unavailable (${error.message})`);
  }

  console.log("");
  if (process.env.HELIX_VPS_HOST && process.env.HELIX_VPS_USER && process.env.HELIX_VPS_KEY_PATH) {
    console.log("VPS mode: host and user env vars detected.");
  } else {
    console.log("VPS mode: set HELIX_VPS_HOST, HELIX_VPS_USER, and HELIX_VPS_KEY_PATH when you are ready. Default SSH port is 2222.");
  }

  if (process.env.HELIX_REMOTE_OLLAMA_HOST) {
    console.log(`Remote inference: ${process.env.HELIX_REMOTE_OLLAMA_HOST}`);
    try {
      const remoteInstalled = await listModels(
        process.env.HELIX_REMOTE_OLLAMA_HOST,
        config.ollama?.requestTimeoutMs ?? 90000
      );
      console.log("Remote models:");
      for (const model of remoteInstalled) {
        console.log(`- ${model}`);
      }
    } catch (error) {
      console.log(`Remote models: unavailable (${error.message})`);
    }
  } else {
    console.log("Remote inference: set HELIX_REMOTE_OLLAMA_HOST or start connect-vps-ollama.cmd.");
  }

  console.log("");
  console.log(`Public sync: ${config.publicKnowledge?.enabled === false ? "disabled" : "enabled"}`);
  console.log(`Local memory DB: ${getMemorySummary(config).dbPath}`);
  console.log(
    `Behavior learning: ${
      config.behaviorLearning?.vscodeTracking === false ? "notes/files/vision only" : "VS Code companion + approval"
    }`
  );
  console.log(`Personal profile mode: ${config.personalProfile?.responseMode || "standard"}`);
}

function printScoreboard(config) {
  const scoreboard = loadScoreboard(config);
  console.log(renderLeaderboard(scoreboard));
}

function printTaskResult(result) {
  console.log(`Mode: ${result.mode}`);
  console.log(`Inference: ${result.inference.target} (${result.inference.host})`);

  if (result.publicKnowledge?.brief) {
    console.log("");
    console.log("Fresh public sync:");
    console.log(result.publicKnowledge.brief);
  }

  if (result.publicKnowledge?.errors?.length) {
    console.log("");
    console.log("Public sync warnings:");
    for (const warning of result.publicKnowledge.errors) {
      console.log(`- ${warning}`);
    }
  }

  console.log("");
  console.log("Contenders:");

  for (const contender of result.contenders) {
    console.log(`- ${contender.brain_id}: ${contender.stance}`);
    console.log(`  Confidence: ${contender.confidence}`);
    console.log(`  Pitch: ${contender.why_judge_should_pick_me}`);
  }

  console.log("");
  console.log(`Judge winner: ${result.judgement.winnerBrainId}`);
  console.log(`Judge bias: ${result.judgement.biasReason}`);
  console.log("");
  console.log("Final answer:");
  console.log(result.judgement.finalAnswer);

  if (result.execution) {
    console.log("");
    console.log(`Execution target: ${result.execution.target}`);
    console.log(`Command: ${result.execution.command}`);
    console.log(`Exit code: ${result.execution.code}`);
    if (result.execution.stdout) {
      console.log("Stdout:");
      console.log(result.execution.stdout);
    }
    if (result.execution.stderr) {
      console.log("Stderr:");
      console.log(result.execution.stderr);
    }
  } else {
    const selected = result.judgement.selectedExecution;
    if (selected?.target && selected.target !== "none") {
      console.log("");
      console.log(`Planned command (${selected.target}): ${selected.shell_command}`);
      console.log(`Reason: ${selected.reason}`);
      console.log("Execution not run. Pass --execute to let Helix run the winning command.");
    }
  }

  console.log("");
  console.log("Leaderboard:");
  console.log(renderLeaderboard(result.scoreboard));
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const config = loadConfig();

  if (!command || command === "help" || command === "--help") {
    printHelp();
    return;
  }

  if (command === "check") {
    await runCheck(config);
    return;
  }

  if (command === "score") {
    printScoreboard(config);
    return;
  }

  if (command === "memory") {
    console.log(renderMemorySummary(getMemorySummary(config)));
    return;
  }

  if (command === "sync") {
    const query = args.join(" ").trim();
    if (!query) {
      throw new Error("Missing topic for sync.");
    }

    const result = await syncPublicKnowledge({ task: query, config });
    console.log(`Synced query: ${result.query}`);
    if (result.brief) {
      console.log(result.brief);
    } else {
      console.log("No public results were returned.");
    }

    if (result.errors.length) {
      console.log("");
      console.log("Warnings:");
      for (const warning of result.errors) {
        console.log(`- ${warning}`);
      }
    }
    return;
  }

  if (command === "learn-note") {
    const note = args.join(" ").trim();
    if (!note) {
      throw new Error("Missing note text.");
    }

    const stored = rememberUserNote(config, note);
    console.log(`Stored note in local memory DB: ${stored.title}`);
    return;
  }

  if (command === "learn-file") {
    const filePath = args.join(" ").trim();
    if (!filePath) {
      throw new Error("Missing file path.");
    }

    const stored = rememberUserFile(config, filePath);
    console.log(`Stored file memory: ${stored.title}`);
    console.log(`Source path: ${stored.sourcePath}`);
    return;
  }

  if (command === "learn-vscode-snapshot") {
    const snapshotPath = args.join(" ").trim();
    if (!snapshotPath) {
      throw new Error("Missing snapshot path.");
    }

    const raw = await fs.promises.readFile(path.resolve(snapshotPath), "utf8");
    const snapshot = JSON.parse(raw);
    const stored = rememberVscodeSnapshot(config, snapshot, process.env);
    console.log(stored.summary);
    console.log(`Signals stored: ${stored.signalCount}`);
    console.log(`Journal: ${stored.encrypted ? "encrypted" : "not encrypted"}`);
    console.log(`Journal path: ${stored.journalPath}`);
    return;
  }

  if (command === "vision") {
    const imagePath = args.join(" ").trim();
    if (!imagePath) {
      throw new Error("Missing image path.");
    }

    const result = await runVisionIngest(config, imagePath);
    console.log(`Vision host: ${result.host}`);
    console.log(`Vision model: ${result.model}`);
    console.log(`Image: ${path.resolve(result.imagePath)}`);
    console.log("");
    console.log(result.summary);
    return;
  }

  if (command === "run-local") {
    const commandText = args.join(" ").trim();
    if (!commandText) {
      throw new Error("Missing PowerShell command.");
    }

    const result = await executeLocalPowerShell(commandText, config);
    console.log(result.stdout || result.stderr || `Exit code: ${result.code}`);
    return;
  }

  if (command === "run-vps") {
    const commandText = args.join(" ").trim();
    if (!commandText) {
      throw new Error("Missing VPS command.");
    }

    const result = await executeVpsCommand(commandText, config);
    console.log(result.stdout || result.stderr || `Exit code: ${result.code}`);
    return;
  }

  if (command === "ask") {
    const flags = parseFlags(args);
    const task = flags.rest.join(" ").trim();

    if (!task) {
      throw new Error("Missing task text for ask.");
    }

    const result = await runTask({
      task,
      config,
      flags
    });

    printTaskResult(result);
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

main().catch((error) => {
  console.error(`Helix AI error: ${error.message}`);
  process.exitCode = 1;
});
