import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runChatTask } from "../src/chat-orchestrator.js";
import { loadConfig, getContenders, getJudge } from "../src/config.js";
import { executeVpsCommand } from "../src/executor.js";
import {
  getBehaviorSummary,
  getMemorySummary,
  rememberBehaviorSignal,
  rememberUserNote,
  renderBehaviorSummary,
  renderMemorySummary
} from "../src/memory.js";
import { listModels } from "../src/ollama.js";
import { syncPublicKnowledge } from "../src/publicKnowledge.js";
import {
  buildScoreboardSnapshot,
  loadScoreboard,
  renderLeaderboard
} from "../src/scoreboard.js";
import {
  buildIdeBootstrap,
  getIdeMemory,
  getIdeSystem,
  listWorkspaceForIde,
  openWorkspaceFileForIde,
  runIdeAction,
  runIdeCommand,
  saveIdeMemory,
  saveWorkspaceFileForIde,
  searchWorkspaceForIde,
  stopIdeCommand
} from "../src/services/ide-service.js";
import { getSpecsSnapshot as collectSpecsSnapshot } from "../src/specs.js";
import { runVisionIngest } from "../src/vision.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const devRendererUrl = process.env.HELIX_RENDERER_URL || "";
const appDataRoot =
  process.env.APPDATA && process.env.APPDATA.trim()
    ? path.join(process.env.APPDATA, "helix-ai")
    : path.join(projectRoot, "data", "runtime");
const startupLogPath = path.join(appDataRoot, "helix-startup.log");

let mainWindow = null;
let specsWindow = null;
let busy = false;

const trimText = (value, max) =>
  !value || value.length <= max ? value || "" : `${value.slice(0, max - 3)}...`;

function logStartup(message) {
  try {
    fs.mkdirSync(appDataRoot, { recursive: true });
    fs.appendFileSync(startupLogPath, `[${new Date().toISOString()}] ${message}\n`);
  } catch {
    // Avoid startup failures caused by debug logging.
  }
}

try {
  const crashDumpsPath = path.join(appDataRoot, "crashDumps");
  const logsPath = path.join(appDataRoot, "logs");
  fs.mkdirSync(crashDumpsPath, { recursive: true });
  fs.mkdirSync(logsPath, { recursive: true });
  app.setPath("crashDumps", crashDumpsPath);
  app.setAppLogsPath(logsPath);
  logStartup(`Configured crash dumps at ${crashDumpsPath}`);
} catch (error) {
  logStartup(`Failed to configure startup paths: ${error.message}`);
}

process.on("uncaughtException", (error) => {
  logStartup(`uncaughtException: ${error?.stack || error?.message || String(error)}`);
});

process.on("unhandledRejection", (reason) => {
  logStartup(`unhandledRejection: ${reason?.stack || reason?.message || String(reason)}`);
});

logStartup("Electron main module loaded.");

function mapBrainRole(role) {
  if (role === "planner" || role === "builder" || role === "critic") {
    return role;
  }

  if (role === "judge") {
    return "critic";
  }

  return role === "contender" ? "builder" : role || "builder";
}

function resolveUiEntry() {
  const appRoot = app.isPackaged ? app.getAppPath() : projectRoot;
  return path.join(appRoot, "dist", "ui", "index.html");
}

function resolveHelixRoot() {
  return app.isPackaged ? path.join(process.resourcesPath, "helix") : projectRoot;
}

function resolveWindowIcon() {
  const iconPath = path.join(projectRoot, "launcher", "assets", "helix-brand.png");
  return fs.existsSync(iconPath) ? iconPath : undefined;
}

async function loadRendererWindow(target, hash = "") {
  if (devRendererUrl) {
    logStartup(`Loading renderer URL ${devRendererUrl}${hash ? `#${hash}` : ""}`);
    await target.loadURL(`${devRendererUrl}${hash ? `#${hash}` : ""}`);
    return;
  }

  logStartup(`Loading renderer file ${resolveUiEntry()}${hash ? `#${hash}` : ""}`);
  await target.loadFile(resolveUiEntry(), hash ? { hash } : undefined);
}

async function withHelixRoot(task) {
  const previous = process.cwd();
  const helixRoot = resolveHelixRoot();
  process.chdir(helixRoot);
  try {
    return await task(helixRoot);
  } finally {
    process.chdir(previous);
  }
}

async function withRuntimeEnv(state, profile, task) {
  const previousHost = process.env.HELIX_REMOTE_OLLAMA_HOST;
  const previousPort = process.env.HELIX_VPS_PORT;

  if (state.remoteHost) {
    process.env.HELIX_REMOTE_OLLAMA_HOST = state.remoteHost;
  }

  if (profile.port) {
    process.env.HELIX_VPS_PORT = profile.port;
  }

  try {
    return await task();
  } finally {
    if (previousHost === undefined) delete process.env.HELIX_REMOTE_OLLAMA_HOST;
    else process.env.HELIX_REMOTE_OLLAMA_HOST = previousHost;

    if (previousPort === undefined) delete process.env.HELIX_VPS_PORT;
    else process.env.HELIX_VPS_PORT = previousPort;
  }
}

function routeText(online, mode, remoteHost) {
  return online
    ? `ONLINE | ${mode.toUpperCase()} | ${trimText(remoteHost || "remote", 42)}`
    : `OFFLINE | ${mode.toUpperCase()}`;
}

function emit(channel, payload) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send(channel, payload);
}

function timestamp() {
  return new Date().toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function logLine(text, level = "system") {
  emit("helix:console", { text, level, timestamp: timestamp() });
}

function logBlock(text, level = "stdout") {
  if (!text) return;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim()) logLine(line, level);
  }
}

function loadProfile(config) {
  return {
    startOnline: config.startup?.startOnline ?? true,
    startExecute: config.startup?.startExecute ?? false,
    startMode: config.startup?.startMode ?? "vps",
    introDurationMs: Number(config.startup?.introDurationMs ?? 1200),
    remoteHost:
      process.env.HELIX_REMOTE_OLLAMA_HOST ||
      config.inference?.defaultRemoteHost ||
      "http://127.0.0.1:11435",
    port: String(process.env.HELIX_VPS_PORT || config.execution?.vps?.defaultPort || 2222)
  };
}

function readState(payload = {}, profile) {
  const mode = payload.mode === "local" || payload.mode === "vps" ? payload.mode : profile.startMode;
  return {
    online: typeof payload.online === "boolean" ? payload.online : profile.startOnline,
    execute: typeof payload.execute === "boolean" ? payload.execute : profile.startExecute,
    mode,
    remoteHost: payload.remoteHost?.trim() || profile.remoteHost
  };
}

function buildBrains(config) {
  const contenders = getContenders(config);
  const judge = getJudge(config);
  return [
    ...contenders.map((brain) => ({
      id: brain.id,
      label: brain.label,
      model: brain.model,
      persona: brain.personality || brain.style || "Contender brain",
      role: mapBrainRole(brain.role)
    })),
    judge
      ? {
          id: judge.id,
          label: judge.label,
          model: judge.model,
          persona: judge.personality || judge.style || "Judge brain",
          role: mapBrainRole(judge.role)
        }
      : null
  ].filter(Boolean);
}

function buildServices(config, profile) {
  const memory = getMemorySummary(config);
  return [
    { label: "Route", value: routeText(profile.startOnline, profile.startMode, profile.remoteHost) },
    { label: "Memory", value: path.basename(memory.dbPath) },
    { label: "Vision", value: config.vision?.enabled === false ? "Disabled" : "Opt-in ready" },
    {
      label: "Learning",
      value:
        config.behaviorLearning?.vscodeTracking === false ? "Notes + vision" : "VS Code + approval"
    }
  ];
}

function canTrackAppBehavior(config) {
  return config.behaviorLearning?.appInteractionTracking !== false;
}

function trackRuntimeSelections(config, state, source) {
  if (!canTrackAppBehavior(config)) return;

  rememberBehaviorSignal(config, {
    category: "mode",
    value: state.mode.toUpperCase(),
    detail: source,
    preferenceKey: "mode",
    preferenceValue: state.mode,
    weight: 1.25
  });
  rememberBehaviorSignal(config, {
    category: "connectivity",
    value: state.online ? "online" : "offline",
    detail: source,
    preferenceKey: "connectivity",
    preferenceValue: state.online ? "online" : "offline",
    weight: 1
  });
  rememberBehaviorSignal(config, {
    category: "execution_style",
    value: state.execute ? "execute" : "plan",
    detail: source,
    preferenceKey: "execution_style",
    preferenceValue: state.execute ? "execute" : "plan",
    weight: 1
  });

  if (state.remoteHost) {
    const remoteHost = trimText(state.remoteHost, 120);
    rememberBehaviorSignal(config, {
      category: "remote_host",
      value: remoteHost,
      detail: source,
      preferenceKey: "remote_host",
      preferenceValue: remoteHost,
      weight: 0.2
    });
  }
}

function trackActionPreference(config, action, detail = "") {
  if (!canTrackAppBehavior(config)) return;

  rememberBehaviorSignal(config, {
    category: "action",
    value: action,
    detail,
    preferenceKey: "favorite_action",
    preferenceValue: action,
    weight: 1.4
  });
}

function trackTopicPreference(config, topic, detail = "") {
  if (!canTrackAppBehavior(config) || !topic) return;

  const value = trimText(topic, 120);
  rememberBehaviorSignal(config, {
    category: "topic",
    value,
    detail,
    preferenceKey: "topic_interest",
    preferenceValue: value,
    weight: 0.8
  });
}

function trackChatBehavior(config, message) {
  if (!canTrackAppBehavior(config) || !message) return;

  rememberBehaviorSignal(config, {
    category: "chat_request",
    value: trimText(message, 120),
    detail: "Message sent from the command deck"
  });
}

async function buildBootstrap() {
  return withHelixRoot(async () => {
    const config = loadConfig();
    const profile = loadProfile(config);
    return {
      projectName: config.projectName || "Helix AI",
      route: routeText(profile.startOnline, profile.startMode, profile.remoteHost),
      statusText: "Helix command deck ready",
      startup: {
        online: profile.startOnline,
        execute: profile.startExecute,
        mode: profile.startMode,
        remoteHost: profile.remoteHost,
        port: profile.port,
        introDurationMs: profile.introDurationMs
      },
      brains: buildBrains(config),
      services: buildServices(config, profile),
      learningRule:
        config.behaviorLearning?.rule ||
        "Helix AI learns from VS Code activity you approve through the Helix AI companion, plus approved notes, files, and vision scans. It does not monitor the rest of your PC."
    };
  });
}

function buildChatPrompt(message, history) {
  const lines = [];
  const messageText = String(message || "").trim();
  const historyTurns = Array.isArray(history) ? history : [];
  const dedupedHistory =
    historyTurns.at(-1)?.role === "user" &&
    String(historyTurns.at(-1)?.text || "").trim() === messageText
      ? historyTurns.slice(0, -1)
      : historyTurns;
  const recentTurns = dedupedHistory.slice(-4);

  if (recentTurns.length) {
    lines.push("Recent chat context:");
    for (const turn of recentTurns) {
      lines.push(`${turn.role || "user"}: ${trimText(turn.text || "", 160)}`);
    }
  }

  lines.push(`User message: ${messageText}`);
  return lines.join("\n");
}

function resolveContenderLabel(result, brainId) {
  return result?.contenders?.find((contender) => contender.brain_id === brainId)?.brain_label || brainId;
}

function buildAnswerMeta(result, scoreboardSnapshot) {
  const parts = [];
  if (result?.judgement?.winnerBrainId) {
    parts.push(`Winner: ${resolveContenderLabel(result, result.judgement.winnerBrainId)}`);
  }
  if (result?.judgement?.judgeBrainLabel) {
    parts.push(`Judge: ${result.judgement.judgeBrainLabel}`);
  }
  if (scoreboardSnapshot?.leader) {
    parts.push(`High score: ${scoreboardSnapshot.leader.label} ${scoreboardSnapshot.highScore}`);
  }
  if (result?.inference?.target && result?.inference?.host) {
    parts.push(`${result.inference.target} @ ${trimText(result.inference.host, 44)}`);
  }
  return parts.join(" | ");
}

function buildEnv(state, profile) {
  return {
    ...process.env,
    HELIX_VPS_PORT: profile.port,
    HELIX_REMOTE_OLLAMA_HOST: state.remoteHost || profile.remoteHost
  };
}

async function withBusy(label, state, task) {
  if (busy) throw new Error("Helix is already working on another action.");
  busy = true;
  emit("helix:status", {
    busy: true,
    text: `Running ${label}`,
    route: routeText(state.online, state.mode, state.remoteHost)
  });
  logLine(`> ${label} [${routeText(state.online, state.mode, state.remoteHost)}]`, "system");
  try {
    const result = await task();
    logLine(`${label} complete.`, "system");
    return result;
  } catch (error) {
    logLine(error.message, "error");
    throw error;
  } finally {
    busy = false;
    emit("helix:status", {
      busy: false,
      text: "Ready",
      route: routeText(state.online, state.mode, state.remoteHost)
    });
  }
}

async function getSpecsSnapshot() {
  return withHelixRoot(async () => {
    const config = loadConfig();
    return collectSpecsSnapshot(config, executeVpsCommand);
  });
}

async function runSystemCheck(config, state, profile) {
  return withRuntimeEnv(state, profile, async () => {
    const lines = [
      `Project: ${config.projectName || "Helix AI"}`,
      `Default mode: ${config.defaultMode}`,
      `Local Ollama host: ${config.ollama.host}`,
      ""
    ];

    try {
      const localModels = await listModels(
        config.ollama.host,
        config.ollama?.requestTimeoutMs ?? 90000
      );
      lines.push("Local models:");
      for (const model of localModels) lines.push(`- ${model}`);
    } catch (error) {
      lines.push(`Local models: unavailable (${error.message})`);
    }

    lines.push("", `Remote host: ${state.remoteHost || "not configured"}`);
    if (state.remoteHost) {
      try {
        const remoteModels = await listModels(
          state.remoteHost,
          config.ollama?.requestTimeoutMs ?? 90000
        );
        lines.push("Remote models:");
        for (const model of remoteModels) lines.push(`- ${model}`);
      } catch (error) {
        lines.push(`Remote models: unavailable (${error.message})`);
      }
    }

    lines.push(
      "",
      renderMemorySummary(getMemorySummary(config)),
      "",
      renderBehaviorSummary(getBehaviorSummary(config)),
      "",
      renderLeaderboard(loadScoreboard(config))
    );
    return lines.join("\n");
  });
}

function formatSyncResult(result) {
  const lines = [`Synced query: ${result.query}`];
  if (result.brief) lines.push("", result.brief);
  if (result.errors?.length) {
    lines.push("", "Warnings:");
    for (const warning of result.errors) lines.push(`- ${warning}`);
  }
  return lines.join("\n");
}

async function runScript(scriptName, state, label, detached = false) {
  return withHelixRoot(async (helixRoot) => {
    const config = loadConfig();
    const profile = loadProfile(config);
    const scriptPath = path.join(helixRoot, "scripts", scriptName);
    if (!fs.existsSync(scriptPath)) throw new Error(`Missing script: ${scriptPath}`);

    if (detached) {
      const child = spawn(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-NoExit", "-File", scriptPath],
        {
          cwd: helixRoot,
          detached: true,
          stdio: "ignore",
          windowsHide: false,
          env: buildEnv(state, profile)
        }
      );
      child.unref();
      return { summary: `${label} opened in a separate PowerShell window.`, detail: `${scriptName} launched.` };
    }

    return new Promise((resolve, reject) => {
      const child = spawn(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
        { cwd: helixRoot, windowsHide: true, env: buildEnv(state, profile) }
      );

      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (chunk) => {
        const text = chunk.toString();
        stdout += text;
        logBlock(text, "stdout");
      });
      child.stderr.on("data", (chunk) => {
        const text = chunk.toString();
        stderr += text;
        logBlock(text, "error");
      });
      child.on("error", reject);
      child.on("close", (code) => {
        if (code === 0) {
          resolve({
            summary: `${label} finished successfully.`,
            detail: stdout.trim() || `${scriptName} completed with no output.`
          });
          return;
        }
        reject(new Error(stderr.trim() || `${label} failed with exit code ${code}.`));
      });
    });
  });
}

async function captureScreenToFile(helixRoot) {
  const scriptPath = path.join(helixRoot, "scripts", "capture-screen.ps1");
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`Missing screen capture script: ${scriptPath}`);
  }

  const outputDir = path.join(helixRoot, "data", "runtime", "vision-captures");
  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, `capture-${Date.now()}.png`);

  return new Promise((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, "-OutputPath", outputPath],
      { cwd: helixRoot, windowsHide: true }
    );

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0 && fs.existsSync(outputPath)) {
        resolve(outputPath);
        return;
      }
      reject(new Error(stderr.trim() || "Helix could not capture the screen."));
    });
  });
}

async function learnFromImage(imagePath, state, profile, config) {
  return withRuntimeEnv(state, profile, async () => {
    const result = await runVisionIngest(config, imagePath);
    logLine(`Vision stored: ${path.basename(result.imagePath)}`, "system");
    logBlock(result.summary, "stdout");
    return {
      summary: `Learned from ${path.basename(result.imagePath)}.`,
      detail: result.summary
    };
  });
}

async function handleChat(payload) {
  return withHelixRoot(async () => {
    const config = loadConfig();
    const profile = loadProfile(config);
    const state = readState(payload, profile);
    const message = payload.message?.trim();
    if (!message) throw new Error("Missing chat message.");
    trackRuntimeSelections(config, state, "chat");
    trackActionPreference(config, "chat", "Conversation request");
    trackChatBehavior(config, message);

    return withBusy("chat", state, async () =>
      withRuntimeEnv(state, profile, async () => {
        const result = await runChatTask({
          task: buildChatPrompt(message, payload.history),
          config,
          flags: { execute: state.execute, online: state.online, mode: state.mode, rest: [] }
        });
        const scoreboard = buildScoreboardSnapshot(result.scoreboard);
        const winnerLabel = resolveContenderLabel(result, result.judgement.winnerBrainId);

        logLine(`Judge winner: ${winnerLabel}`, "system");
        logLine(`Judge: ${result.judgement.judgeBrainLabel}`, "system");
        logLine(`Inference: ${result.inference.target} (${result.inference.host})`, "system");
        if (result.publicKnowledge?.brief) logBlock(result.publicKnowledge.brief, "stdout");

        return {
          answer: result.judgement.finalAnswer,
          meta: buildAnswerMeta(result, scoreboard),
          scoreboard
        };
      })
    );
  });
}

async function handleRememberNote(payload) {
  return withHelixRoot(async () => {
    const config = loadConfig();
    const profile = loadProfile(config);
    const state = readState(payload, profile);
    const note = payload.note?.trim();
    if (!note) throw new Error("Write a preference note before saving.");
    trackRuntimeSelections(config, state, "learning note");
    trackActionPreference(config, "remember_note", payload.title?.trim() || "Behavior preference");

    return withBusy("learning note", state, async () => {
      const stored = rememberUserNote(config, note, payload.title?.trim() || "Behavior preference");
      logLine(`Stored note: ${stored.title}`, "system");
      return {
        summary: `Saved to memory: ${stored.title}`,
        detail: stored.content
      };
    });
  });
}

async function handleVisionImport(payload) {
  return withHelixRoot(async () => {
    const config = loadConfig();
    const profile = loadProfile(config);
    const state = readState(payload, profile);
    const selection = await dialog.showOpenDialog(mainWindow || undefined, {
      title: "Choose an image for Helix vision",
      properties: ["openFile"],
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "bmp"] }]
    });

    if (selection.canceled || selection.filePaths.length === 0) {
      return { summary: "Image import canceled.", detail: "" };
    }

    trackRuntimeSelections(config, state, "vision import");
    trackActionPreference(config, "vision_import", path.basename(selection.filePaths[0]));
    return withBusy("vision import", state, async () =>
      learnFromImage(selection.filePaths[0], state, profile, config)
    );
  });
}

async function handleVisionCapture(payload) {
  return withHelixRoot(async (helixRoot) => {
    const config = loadConfig();
    const profile = loadProfile(config);
    const state = readState(payload, profile);
    trackRuntimeSelections(config, state, "screen vision");
    trackActionPreference(config, "screen_capture", "User-triggered screen capture");

    return withBusy("screen vision", state, async () => {
      const imagePath = await captureScreenToFile(helixRoot);
      return learnFromImage(imagePath, state, profile, config);
    });
  });
}

async function handleAction(payload) {
  return withHelixRoot(async () => {
    const config = loadConfig();
    const profile = loadProfile(config);
    const state = readState(payload, profile);
    const action = payload.action;
    const topic = payload.topic?.trim() || "AI control panel";
    trackRuntimeSelections(config, state, `action:${action}`);
    trackActionPreference(config, action, topic);
    trackTopicPreference(config, topic, action);

    return withBusy(action, state, async () => {
      switch (action) {
        case "check": {
          const detail = await runSystemCheck(config, state, profile);
          logBlock(detail, "stdout");
          return { summary: "System check complete.", detail };
        }
        case "score": {
          const detail = renderLeaderboard(loadScoreboard(config));
          logBlock(detail, "stdout");
          return { summary: "Leaderboard loaded.", detail };
        }
        case "memory": {
          const detail = renderMemorySummary(getMemorySummary(config));
          logBlock(detail, "stdout");
          return { summary: "Local memory summary loaded.", detail };
        }
        case "sync": {
          const result = await withRuntimeEnv(state, profile, async () =>
            syncPublicKnowledge({ task: topic, config })
          );
          const detail = formatSyncResult(result);
          logBlock(detail, "stdout");
          return { summary: `Public sync complete for "${topic}".`, detail };
        }
        case "setup":
          return runScript("setup-vps-ollama.ps1", state, "VPS setup");
        case "update":
          return runScript("update-helix.ps1", state, "Update");
        case "deploy":
          return runScript("deploy-desktop.ps1", state, "Desktop deploy");
        case "rebuild":
          return runScript("build-electron.ps1", state, "Rebuild");
        case "tunnel":
          return runScript("connect-vps-ollama.ps1", state, "Tunnel", true);
        default:
          throw new Error(`Unknown action: ${action}`);
      }
    });
  });
}

async function createMainWindow() {
  const icon = resolveWindowIcon();
  const title = await withHelixRoot(async () => loadConfig().projectName || "Helix AI");
  logStartup(`Creating main window with title "${title}".`);
  mainWindow = new BrowserWindow({
    width: 1560,
    height: 960,
    minWidth: 1240,
    minHeight: 820,
    backgroundColor: "#040507",
    autoHideMenuBar: true,
    title,
    icon,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.on("did-finish-load", () => {
    logStartup("Main window finished loading.");
  });
  mainWindow.webContents.on("did-fail-load", (_event, code, description, url) => {
    logStartup(`Main window failed to load (${code}): ${description} @ ${url}`);
  });
  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    logStartup(`Renderer process gone: ${details.reason}`);
  });
  mainWindow.on("unresponsive", () => {
    logStartup("Main window became unresponsive.");
  });

  await loadRendererWindow(mainWindow);
  const bootstrap = await buildBootstrap();
  emit("helix:status", { busy: false, text: bootstrap.statusText, route: bootstrap.route });

  mainWindow.on("closed", () => {
    logStartup("Main window closed.");
    mainWindow = null;
  });
}

async function openSpecsWindow() {
  if (specsWindow && !specsWindow.isDestroyed()) {
    specsWindow.focus();
    return;
  }

  const icon = resolveWindowIcon();
  const title = await withHelixRoot(async () => `${loadConfig().projectName || "Helix AI"} Specs`);
  specsWindow = new BrowserWindow({
    width: 980,
    height: 760,
    minWidth: 860,
    minHeight: 640,
    backgroundColor: "#040507",
    autoHideMenuBar: true,
    title,
    icon,
    parent: mainWindow || undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  await loadRendererWindow(specsWindow, "specs");
  specsWindow.on("closed", () => {
    specsWindow = null;
  });
}

ipcMain.handle("helix:get-bootstrap", () => buildBootstrap());
ipcMain.handle("helix:open-specs-window", async () => {
  await openSpecsWindow();
  return { ok: true };
});
ipcMain.handle("helix:get-specs", () => getSpecsSnapshot());
ipcMain.handle("helix:send-chat", (_event, payload) => handleChat(payload));
ipcMain.handle("helix:run-action", (_event, payload) => handleAction(payload));
ipcMain.handle("helix:remember-note", (_event, payload) => handleRememberNote(payload));
ipcMain.handle("helix:import-vision-image", (_event, payload) => handleVisionImport(payload));
ipcMain.handle("helix:capture-vision-screen", (_event, payload) => handleVisionCapture(payload));
ipcMain.handle("helix:ide-bootstrap", () =>
  withHelixRoot(async (helixRoot) => {
    const config = loadConfig();
    return buildIdeBootstrap({ config, workspaceRoot: helixRoot });
  })
);
ipcMain.handle("helix:ide-list-workspace", (_event, payload) =>
  withHelixRoot(async (helixRoot) =>
    listWorkspaceForIde({
      workspaceRoot: helixRoot,
      depth: Number(payload?.depth || 4)
    })
  )
);
ipcMain.handle("helix:ide-open-file", (_event, payload) =>
  withHelixRoot(async (helixRoot) =>
    openWorkspaceFileForIde({
      workspaceRoot: helixRoot,
      relativePath: payload?.path || ""
    })
  )
);
ipcMain.handle("helix:ide-save-file", (_event, payload) =>
  withHelixRoot(async (helixRoot) =>
    saveWorkspaceFileForIde({
      workspaceRoot: helixRoot,
      relativePath: payload?.path || "",
      content: payload?.content || ""
    })
  )
);
ipcMain.handle("helix:ide-search", (_event, payload) =>
  withHelixRoot(async (helixRoot) =>
    searchWorkspaceForIde({
      workspaceRoot: helixRoot,
      query: payload?.query || ""
    })
  )
);
ipcMain.handle("helix:ide-memory", (_event, payload) =>
  withHelixRoot(async () => {
    const config = loadConfig();
    return getIdeMemory({
      config,
      kind: payload?.kind || "",
      limit: Number(payload?.limit || 16)
    });
  })
);
ipcMain.handle("helix:ide-save-memory", (_event, payload) =>
  withHelixRoot(async () => {
    const config = loadConfig();
    return saveIdeMemory({
      config,
      payload: payload || {}
    });
  })
);
ipcMain.handle("helix:ide-system", () =>
  withHelixRoot(async (helixRoot) => getIdeSystem({ workspaceRoot: helixRoot }))
);
ipcMain.handle("helix:ide-run-command", (_event, payload) =>
  withHelixRoot(async (helixRoot) =>
    runIdeCommand(
      {
        workspaceRoot: helixRoot,
        command: payload?.command || ""
      },
      {
        onStart: (entry) =>
          {
            emit("helix:ide-log", {
              level: "system",
              message: `> ${entry.command}`,
              timestamp: timestamp()
            });
            emit("helix:ide-terminal", {
              ...entry,
              type: "start",
              text: `> ${entry.command}\n`,
              timestamp: timestamp()
            });
          },
        onOutput: (entry) =>
          emit("helix:ide-terminal", {
            ...entry,
            timestamp: timestamp()
          }),
        onExit: (entry) => {
          emit("helix:ide-log", {
            level: entry.failed ? "error" : "system",
            message: entry.failed
              ? `Command failed with exit code ${entry.code}.`
              : `Command finished with exit code ${entry.code}.`,
            timestamp: timestamp()
          });
          emit("helix:ide-terminal", {
            ...entry,
            type: "exit",
            text: entry.failed
              ? `\n[exit ${entry.code}] command failed\n`
              : `\n[exit ${entry.code}] command finished\n`,
            timestamp: timestamp()
          });
        }
      }
    )
  )
);
ipcMain.handle("helix:ide-stop-command", (_event, payload) => ({
  stopped: stopIdeCommand({ commandId: payload?.commandId || "" })
}));
ipcMain.handle("helix:ide-run-action", (_event, payload) =>
  withHelixRoot(async (helixRoot) => {
    const config = loadConfig();
    const profile = loadProfile(config);
    const flags = readState(payload?.flags || payload || {}, profile);
    const action = payload?.action || "build";
    const task = payload?.task || "";

    trackRuntimeSelections(config, flags, `ide:${action}`);
    trackActionPreference(config, action, task);
    if (payload?.context?.currentFile) {
      trackTopicPreference(config, payload.context.currentFile, action);
    }

    return withBusy(`ide ${action}`, flags, async () =>
      runIdeAction(
        {
          task,
          action,
          context: payload?.context || {},
          config,
          flags,
          workspaceRoot: helixRoot
        },
        {
          onStage: (entry) => emit("helix:ide-stage", entry),
          onLog: (entry) =>
            emit("helix:ide-log", {
              ...entry,
              timestamp: entry.timestamp || timestamp()
            }),
          onTerminal: (entry) => emit("helix:ide-terminal", entry)
        }
      )
    );
  })
);

app.whenReady().then(async () => {
  logStartup("App ready event received.");
  await createMainWindow();
  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) await createMainWindow();
  });
});

app.on("window-all-closed", () => {
  logStartup("window-all-closed fired.");
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  logStartup("before-quit fired.");
});

app.on("will-quit", () => {
  logStartup("will-quit fired.");
});
