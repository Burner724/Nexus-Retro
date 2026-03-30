const vscode = require("vscode");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");

const WATCH_KEY = "codexPersonal.watchEnabled";
const PROFILE_KEY_SECRET = "codexPersonal.profileKey";
const output = vscode.window.createOutputChannel("Helix AI Companion");

function getConfig() {
  return vscode.workspace.getConfiguration("codexPersonal");
}

function isEnabled() {
  return getConfig().get("enabled", true);
}

function isWatching(context) {
  return context.globalState.get(WATCH_KEY, true);
}

async function setWatching(context, value) {
  await context.globalState.update(WATCH_KEY, value);
}

function shouldTrackDocument(document) {
  if (!document) return false;
  if (document.isUntitled) return false;
  if (document.uri.scheme !== "file") return false;
  if (document.lineCount > 12000) return false;
  return true;
}

function resolveHelixRoot() {
  const explicit = String(getConfig().get("helixRoot", "") || "").trim();
  const candidates = [];

  if (explicit) {
    candidates.push(explicit);
  }

  for (const folder of vscode.workspace.workspaceFolders || []) {
    candidates.push(folder.uri.fsPath);
  }

  for (const candidate of candidates) {
    if (!candidate) continue;
    const helixConfig = path.join(candidate, "helix.config.json");
    const helixCli = path.join(candidate, "src", "cli.js");
    if (fs.existsSync(helixConfig) && fs.existsSync(helixCli)) {
      return candidate;
    }
  }

  return "";
}

function countMatches(text, regex) {
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

function detectIndent(lines) {
  let tabLines = 0;
  const spaceIndents = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    if (line.startsWith("\t")) {
      tabLines += 1;
      continue;
    }

    const match = line.match(/^( +)\S/);
    if (match) {
      spaceIndents.push(match[1].length);
    }
  }

  if (tabLines > spaceIndents.length) {
    return { indentStyle: "tabs", indentSize: 1 };
  }

  const normalized = spaceIndents
    .map((value) => (value % 4 === 0 ? 4 : value % 2 === 0 ? 2 : value))
    .filter(Boolean);
  const indentSize = normalized.length
    ? normalized
        .sort((left, right) => normalized.filter((value) => value === left).length - normalized.filter((value) => value === right).length)
        .pop()
    : 2;

  return { indentStyle: "spaces", indentSize };
}

function detectNamingStyle(text) {
  const identifiers = text.match(/\b[A-Za-z_][A-Za-z0-9_]{2,}\b/g) || [];
  let camel = 0;
  let pascal = 0;
  let snake = 0;

  for (const token of identifiers.slice(0, 800)) {
    if (/^[a-z]+(?:[A-Z][a-z0-9]+)+$/.test(token)) camel += 1;
    else if (/^[A-Z][A-Za-z0-9]+$/.test(token)) pascal += 1;
    else if (/^[a-z0-9]+(?:_[a-z0-9]+)+$/.test(token)) snake += 1;
  }

  if (camel >= pascal && camel >= snake && camel > 0) return "camelCase";
  if (pascal >= camel && pascal >= snake && pascal > 0) return "PascalCase";
  if (snake > 0) return "snake_case";
  return "mixed";
}

function collectStyleHints(document) {
  if (!shouldTrackDocument(document)) {
    return {};
  }

  const text = document.getText().slice(0, 60000);
  const lines = text.split(/\r?\n/).slice(0, 800);
  const { indentStyle, indentSize } = detectIndent(lines);
  const singleQuotes = countMatches(text, /'[^'\n]*'/g);
  const doubleQuotes = countMatches(text, /"[^"\n]*"/g);
  const semicolonLines = countMatches(text, /;\s*$/gm);
  const lineComments = countMatches(text, /^\s*(\/\/|#)/gm);
  const blockComments = countMatches(text, /\/\*[\s\S]*?\*\//g);

  return {
    indentStyle,
    indentSize,
    quoteStyle: singleQuotes >= doubleQuotes ? "single" : "double",
    semicolonStyle: semicolonLines >= Math.max(6, Math.floor(lines.length * 0.2)) ? "prefer" : "minimal",
    commentStyle: blockComments > lineComments ? "block-heavy" : lineComments > 0 ? "line-heavy" : "light",
    namingStyle: detectNamingStyle(text)
  };
}

function relativeToWorkspace(document) {
  if (!document?.uri?.fsPath) return "";
  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  if (!folder) return path.basename(document.uri.fsPath);
  return path.relative(folder.uri.fsPath, document.uri.fsPath) || path.basename(document.uri.fsPath);
}

function collectSnapshot(reason, extra = {}, state = {}) {
  const editor = vscode.window.activeTextEditor;
  const document = editor?.document;
  const workspaceFolder = document ? vscode.workspace.getWorkspaceFolder(document.uri) : undefined;
  const selection = editor?.selection;

  return {
    reason,
    capturedAt: new Date().toISOString(),
    workspace: workspaceFolder
      ? {
          name: workspaceFolder.name,
          path: workspaceFolder.uri.fsPath
        }
      : null,
    activeFile: shouldTrackDocument(document)
      ? {
          path: document.uri.fsPath,
          fileName: path.basename(document.uri.fsPath),
          relativePath: relativeToWorkspace(document),
          languageId: document.languageId,
          lineCount: document.lineCount
        }
      : null,
    selection: selection
      ? {
          startLine: selection.start.line + 1,
          endLine: selection.end.line + 1,
          isEmpty: selection.isEmpty
        }
      : null,
    openEditors: vscode.window.visibleTextEditors
      .map((item) => ({
        relativePath: relativeToWorkspace(item.document),
        languageId: item.document.languageId
      }))
      .slice(0, 8),
    terminals: vscode.window.terminals.map((item) => item.name).slice(0, 5),
    recentCommands: (state.recentCommands || []).slice(-6),
    styleHints: collectStyleHints(document),
    changeSummary: extra.changeSummary || null
  };
}

async function getOrCreateProfileKey(context) {
  const stored = await context.secrets.get(PROFILE_KEY_SECRET);
  if (stored) return stored;

  const generated = crypto.randomBytes(32).toString("base64");
  await context.secrets.store(PROFILE_KEY_SECRET, generated);
  return generated;
}

async function writeSnapshotFile(context, snapshot) {
  const folder = context.globalStorageUri.fsPath;
  fs.mkdirSync(folder, { recursive: true });
  const filePath = path.join(folder, `snapshot-${Date.now()}.json`);
  fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), "utf8");
  return filePath;
}

function summarizeSnapshot(snapshot) {
  const fileName = snapshot.activeFile?.relativePath || snapshot.activeFile?.fileName || "no active file";
  const language = snapshot.activeFile?.languageId || "unknown";
  return `${snapshot.reason} | ${fileName} | ${language}`;
}

async function runHelixLearn(context, snapshot, manual = false) {
  if (!isEnabled()) return;

  const helixRoot = resolveHelixRoot();
  if (!helixRoot) {
    if (manual) {
      vscode.window.showWarningMessage("Helix AI Companion could not find your Helix AI folder.");
    }
    return;
  }

  const snapshotPath = await writeSnapshotFile(context, snapshot);
  const profileKey = await getOrCreateProfileKey(context);
  const cliPath = path.join(helixRoot, "src", "cli.js");
  if (!fs.existsSync(cliPath)) {
    if (manual) {
      vscode.window.showWarningMessage("Helix AI Companion could not find the Helix AI CLI.");
    }
    return;
  }

  const env = {
    ...process.env,
    HELIX_PERSONAL_PROFILE_KEY: profileKey
  };

  output.appendLine(`Learning: ${summarizeSnapshot(snapshot)}`);

  await new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath, "learn-vscode-snapshot", snapshotPath], {
      cwd: helixRoot,
      env,
      windowsHide: true
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      output.appendLine(`Learn error: ${error.message}`);
      if (manual) {
        vscode.window.showErrorMessage(`Helix AI Companion failed: ${error.message}`);
      }
      resolve();
    });
    child.on("close", () => {
      if (stdout.trim()) output.appendLine(stdout.trim());
      if (stderr.trim()) output.appendLine(stderr.trim());
      if (manual) {
        const summaryLine = stdout.split(/\r?\n/).find((line) => line.trim()) || "Context learned.";
        vscode.window.showInformationMessage(summaryLine.trim());
      }
      resolve();
    });
  });
}

function createStatusBar(context) {
  const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  item.command = "codexPersonal.toggleWatching";
  item.text = isWatching(context) ? "$(pulse) Helix AI" : "$(circle-slash) Helix AI";
  item.tooltip = isWatching(context)
    ? "Helix AI Companion is learning from approved VS Code activity."
    : "Helix AI Companion watching is paused.";
  item.show();
  return item;
}

function updateStatusBar(context, item) {
  item.text = isWatching(context) ? "$(pulse) Helix AI" : "$(circle-slash) Helix AI";
  item.tooltip = isWatching(context)
    ? "Helix AI Companion is learning from approved VS Code activity."
    : "Helix AI Companion watching is paused.";
}

function sanitizeCommand(command) {
  if (!command || String(command).startsWith("codexPersonal.")) {
    return "";
  }
  return String(command);
}

function touchedLinesFromChanges(changes = []) {
  let touched = 0;
  let insertedCharacters = 0;

  for (const change of changes) {
    const rangeLines = Math.max(1, change.range.end.line - change.range.start.line + 1);
    touched += rangeLines;
    insertedCharacters += change.text.length;
  }

  return {
    touchedLines: touched,
    insertedCharacters
  };
}

function activate(context) {
  if (!isEnabled()) {
    return;
  }

  const state = {
    recentCommands: [],
    timer: null,
    pending: null,
    busy: false
  };

  const statusBar = createStatusBar(context);
  context.subscriptions.push(statusBar, output);

  const queueLearn = (reason, extra = {}, manual = false) => {
    if (!isWatching(context) && !manual) return;

    state.pending = { reason, extra, manual };

    if (state.timer) {
      clearTimeout(state.timer);
    }

    state.timer = setTimeout(async () => {
      if (state.busy || !state.pending) {
        return;
      }

      const pending = state.pending;
      state.pending = null;
      state.busy = true;

      try {
        const snapshot = collectSnapshot(pending.reason, pending.extra, state);
        await runHelixLearn(context, snapshot, pending.manual);
      } finally {
        state.busy = false;
      }
    }, manual ? 50 : 900);
  };

  context.subscriptions.push(
    vscode.commands.registerCommand("codexPersonal.watchWhatIDo", async () => {
      await setWatching(context, true);
      updateStatusBar(context, statusBar);
      queueLearn("watch-what-i-do", {}, true);
    }),
    vscode.commands.registerCommand("codexPersonal.learnFromThis", () => {
      queueLearn("learn-from-this", {}, true);
    }),
    vscode.commands.registerCommand("codexPersonal.toggleWatching", async () => {
      const next = !isWatching(context);
      await setWatching(context, next);
      updateStatusBar(context, statusBar);
      vscode.window.showInformationMessage(
        next
          ? "Helix AI Companion is now watching approved VS Code activity."
          : "Helix AI Companion watching is paused."
      );
    }),
    vscode.commands.onDidExecuteCommand((event) => {
      const commandName = sanitizeCommand(event.command);
      if (!commandName) return;
      state.recentCommands.push(commandName);
      state.recentCommands = state.recentCommands.slice(-12);
      if (isWatching(context)) {
        queueLearn("command");
      }
    }),
    vscode.window.onDidChangeActiveTextEditor(() => {
      if (getConfig().get("autoLearnOnSwitch", true)) {
        queueLearn("editor-switch");
      }
    }),
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (!getConfig().get("autoLearnOnSave", true) || !shouldTrackDocument(document)) {
        return;
      }

      queueLearn("save");
    }),
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (!shouldTrackDocument(event.document)) {
        return;
      }

      queueLearn("edit", { changeSummary: touchedLinesFromChanges(event.contentChanges) });
    }),
    vscode.window.onDidChangeTextEditorSelection((event) => {
      if (!shouldTrackDocument(event.textEditor.document)) {
        return;
      }

      queueLearn("selection");
    })
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
