import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { rememberBehaviorSignal } from "./memory.js";
import { nowIso, truncateText } from "./utils.js";

const DEFAULT_JOURNAL_PATH = path.join("data", "personal", "vscode-journal.enc");
const DEFAULT_KEY_ENV = "HELIX_PERSONAL_PROFILE_KEY";

function resolveJournalPath(config) {
  return path.resolve(
    process.cwd(),
    config.personalProfile?.encryptedJournalPath || DEFAULT_JOURNAL_PATH
  );
}

function getProfileKey(config, env = process.env) {
  const keyEnv = config.personalProfile?.keyEnv || DEFAULT_KEY_ENV;
  return String(env[keyEnv] || "").trim();
}

function deriveCipherKey(secret) {
  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

function encryptRecord(record, secret) {
  const iv = crypto.randomBytes(12);
  const key = deriveCipherKey(secret);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(record), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    version: 1,
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    payload: ciphertext.toString("base64")
  });
}

function appendEncryptedJournalRecord(config, record, env = process.env) {
  const secret = getProfileKey(config, env);
  const journalPath = resolveJournalPath(config);
  fs.mkdirSync(path.dirname(journalPath), { recursive: true });

  if (!secret) {
    return {
      encrypted: false,
      journalPath,
      reason: `Missing ${config.personalProfile?.keyEnv || DEFAULT_KEY_ENV}`
    };
  }

  const encryptedLine = encryptRecord(record, secret);
  fs.appendFileSync(journalPath, `${encryptedLine}\n`, "utf8");

  return {
    encrypted: true,
    journalPath
  };
}

function relativeWorkspacePath(snapshotPath, workspacePath) {
  if (!snapshotPath) return "";
  if (!workspacePath) return snapshotPath;

  const resolvedSnapshot = path.resolve(snapshotPath);
  const resolvedWorkspace = path.resolve(workspacePath);
  if (!resolvedSnapshot.toLowerCase().startsWith(resolvedWorkspace.toLowerCase())) {
    return resolvedSnapshot;
  }

  return path.relative(resolvedWorkspace, resolvedSnapshot) || path.basename(resolvedSnapshot);
}

function buildStyleSignals(styleHints = {}) {
  const signals = [];

  if (styleHints.indentStyle) {
    signals.push({
      category: "vscode_style",
      value: `indent ${styleHints.indentStyle}`,
      preferenceKey: "vscode_indent_style",
      preferenceValue: styleHints.indentStyle,
      weight: 1.4
    });
  }

  if (styleHints.indentSize) {
    signals.push({
      category: "vscode_style",
      value: `indent ${styleHints.indentSize}`,
      preferenceKey: "vscode_indent_size",
      preferenceValue: String(styleHints.indentSize),
      weight: 1.4
    });
  }

  if (styleHints.quoteStyle) {
    signals.push({
      category: "vscode_style",
      value: `quotes ${styleHints.quoteStyle}`,
      preferenceKey: "vscode_quote_style",
      preferenceValue: styleHints.quoteStyle,
      weight: 1.1
    });
  }

  if (styleHints.semicolonStyle) {
    signals.push({
      category: "vscode_style",
      value: `semicolons ${styleHints.semicolonStyle}`,
      preferenceKey: "vscode_semicolon_style",
      preferenceValue: styleHints.semicolonStyle,
      weight: 1.1
    });
  }

  if (styleHints.commentStyle) {
    signals.push({
      category: "vscode_style",
      value: `comments ${styleHints.commentStyle}`,
      preferenceKey: "vscode_comment_style",
      preferenceValue: styleHints.commentStyle,
      weight: 0.8
    });
  }

  if (styleHints.namingStyle) {
    signals.push({
      category: "vscode_style",
      value: `naming ${styleHints.namingStyle}`,
      preferenceKey: "vscode_naming_style",
      preferenceValue: styleHints.namingStyle,
      weight: 1
    });
  }

  return signals;
}

function snapshotToSignals(snapshot) {
  const signals = [];
  const workspaceName = snapshot.workspace?.name;
  const workspacePath = snapshot.workspace?.path;
  const filePath = snapshot.activeFile?.path;
  const fileExtension = filePath ? path.extname(filePath).toLowerCase() : "";
  const relativePath = relativeWorkspacePath(filePath, workspacePath);
  const languageId = snapshot.activeFile?.languageId;

  signals.push({
    category: "vscode_event",
    value: snapshot.reason || "manual",
    detail: truncateText(relativePath || snapshot.activeFile?.fileName || "no-file", 140),
    preferenceKey: "vscode_trigger",
    preferenceValue: snapshot.reason || "manual",
    weight: 0.7
  });

  if (workspaceName) {
    signals.push({
      category: "vscode_workspace",
      value: workspaceName,
      detail: workspacePath || "",
      preferenceKey: "vscode_workspace",
      preferenceValue: workspaceName,
      weight: 0.5
    });
  }

  if (languageId) {
    signals.push({
      category: "vscode_language",
      value: languageId,
      detail: relativePath,
      preferenceKey: "vscode_language",
      preferenceValue: languageId,
      weight: 1.6
    });
  }

  if (fileExtension) {
    signals.push({
      category: "vscode_extension",
      value: fileExtension,
      detail: relativePath,
      preferenceKey: "vscode_extension",
      preferenceValue: fileExtension,
      weight: 1
    });
  }

  if (snapshot.changeSummary?.touchedLines) {
    signals.push({
      category: "vscode_edit",
      value: `${snapshot.changeSummary.touchedLines} lines touched`,
      detail: relativePath,
      preferenceKey: "vscode_edit_scale",
      preferenceValue:
        snapshot.changeSummary.touchedLines >= 20 ? "large" : snapshot.changeSummary.touchedLines >= 6 ? "medium" : "small",
      weight: 0.5
    });
  }

  for (const commandName of snapshot.recentCommands || []) {
    if (!commandName) continue;
    signals.push({
      category: "vscode_command",
      value: commandName,
      detail: snapshot.reason || "command",
      preferenceKey: "vscode_command",
      preferenceValue: commandName,
      weight: 0.45
    });
  }

  for (const signal of buildStyleSignals(snapshot.styleHints)) {
    signals.push({ ...signal, detail: relativePath });
  }

  return signals;
}

function summarizeSnapshot(snapshot, journalResult) {
  const languageId = snapshot.activeFile?.languageId || "unknown";
  const fileName = snapshot.activeFile?.fileName || "No active file";
  const workspaceName = snapshot.workspace?.name || "No workspace";
  const encryptionText = journalResult.encrypted
    ? "encrypted journal saved"
    : `journal skipped (${journalResult.reason})`;

  return `${snapshot.reason || "manual"} captured for ${fileName} in ${workspaceName} [${languageId}] - ${encryptionText}`;
}

export function rememberVscodeSnapshot(config, snapshot, env = process.env) {
  const record = {
    version: 1,
    capturedAt: nowIso(),
    scope: "vscode",
    snapshot
  };

  const journalResult = appendEncryptedJournalRecord(config, record, env);
  const signals = snapshotToSignals(snapshot);

  for (const signal of signals) {
    rememberBehaviorSignal(config, signal);
  }

  return {
    summary: summarizeSnapshot(snapshot, journalResult),
    encrypted: journalResult.encrypted,
    journalPath: journalResult.journalPath,
    signalCount: signals.length
  };
}
