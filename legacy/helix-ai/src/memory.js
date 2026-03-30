import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { nowIso, truncateText } from "./utils.js";

const DEFAULT_DB_PATH = path.join("data", "helix-memory.db");

function resolveDbPath(config) {
  return path.resolve(process.cwd(), config.memory?.dbPath || DEFAULT_DB_PATH);
}

function openDb(config) {
  const dbPath = resolveDbPath(config);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS brain_lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      brain_id TEXT NOT NULL,
      peer_brain_id TEXT,
      lesson_type TEXT NOT NULL,
      lesson TEXT NOT NULL,
      task TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shared_lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson TEXT NOT NULL,
      task TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS public_knowledge (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      external_id TEXT NOT NULL,
      query TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      url TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      UNIQUE(source, external_id)
    );

    CREATE TABLE IF NOT EXISTS sync_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      query TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      result_count INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_memories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      source_path TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS behavior_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      value TEXT NOT NULL,
      detail TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS behavior_preferences (
      pref_key TEXT NOT NULL,
      pref_value TEXT NOT NULL,
      weight REAL NOT NULL DEFAULT 0,
      sample_count INTEGER NOT NULL DEFAULT 0,
      last_seen_at TEXT NOT NULL,
      PRIMARY KEY (pref_key, pref_value)
    );
  `);

  return db;
}

function withDb(config, callback) {
  const db = openDb(config);
  try {
    return callback(db);
  } finally {
    db.close();
  }
}

function formatMemories(rows) {
  return rows.map((row, index) => `${index + 1}. ${row.title}: ${row.content}`).join("\n");
}

function formatBehaviorKey(key) {
  return String(key || "behavior")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pickTopPreferences(rows, limit) {
  const selected = [];
  const seen = new Set();

  for (const row of rows) {
    if (seen.has(row.pref_key)) continue;
    selected.push(row);
    seen.add(row.pref_key);
    if (selected.length >= limit) break;
  }

  return selected;
}

export function getMemoryDbPath(config) {
  return resolveDbPath(config);
}

export function getMemorySummary(config) {
  return withDb(config, (db) => {
    const scalar = (sql) => db.prepare(sql).get()?.value ?? 0;
    return {
      dbPath: resolveDbPath(config),
      brainLessons: scalar("SELECT COUNT(*) AS value FROM brain_lessons"),
      sharedLessons: scalar("SELECT COUNT(*) AS value FROM shared_lessons"),
      publicKnowledge: scalar("SELECT COUNT(*) AS value FROM public_knowledge"),
      syncRuns: scalar("SELECT COUNT(*) AS value FROM sync_runs"),
      userMemories: scalar("SELECT COUNT(*) AS value FROM user_memories"),
      behaviorEvents: scalar("SELECT COUNT(*) AS value FROM behavior_events"),
      behaviorPreferences: scalar("SELECT COUNT(*) AS value FROM behavior_preferences"),
      latestUserMemories: db
        .prepare(
          `SELECT title, content
           FROM user_memories
           ORDER BY id DESC
           LIMIT 3`
        )
        .all(),
      latestKnowledge: db
        .prepare(
          `SELECT source, title, summary, url
           FROM public_knowledge
           ORDER BY id DESC
           LIMIT 3`
        )
        .all(),
      topBehaviorPreferences: pickTopPreferences(
        db
          .prepare(
            `SELECT pref_key, pref_value, weight, sample_count, last_seen_at
             FROM behavior_preferences
             ORDER BY weight DESC, sample_count DESC, last_seen_at DESC`
          )
          .all(),
        4
      )
    };
  });
}

export function renderMemorySummary(summary) {
  const lines = [
    `DB: ${summary.dbPath}`,
    `Brain lessons: ${summary.brainLessons}`,
    `Shared lessons: ${summary.sharedLessons}`,
    `Public knowledge rows: ${summary.publicKnowledge}`,
    `Sync runs: ${summary.syncRuns}`,
    `User memories: ${summary.userMemories}`,
    `Behavior events: ${summary.behaviorEvents}`,
    `Behavior preferences: ${summary.behaviorPreferences}`
  ];

  if (summary.latestUserMemories.length) {
    lines.push("");
    lines.push("Latest user memories:");
    lines.push(formatMemories(summary.latestUserMemories));
  }

  if (summary.latestKnowledge.length) {
    lines.push("");
    lines.push("Latest public knowledge:");
    lines.push(
      summary.latestKnowledge
        .map(
          (row, index) =>
            `${index + 1}. [${row.source}] ${row.title}: ${truncateText(row.summary, 120)} (${row.url})`
        )
        .join("\n")
    );
  }

  if (summary.topBehaviorPreferences.length) {
    lines.push("");
    lines.push("Observed Helix app preferences:");
    lines.push(
      summary.topBehaviorPreferences
        .map(
          (row, index) =>
            `${index + 1}. ${formatBehaviorKey(row.pref_key)} -> ${row.pref_value} (${row.sample_count} samples)`
        )
        .join("\n")
    );
  }

  return lines.join("\n");
}

export function storePublicKnowledgeEntries(config, query, entries) {
  if (!entries.length) {
    return;
  }

  withDb(config, (db) => {
    const syncedAt = nowIso();
    const upsert = db.prepare(
      `INSERT INTO public_knowledge (source, external_id, query, title, summary, url, synced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(source, external_id) DO UPDATE SET
         query = excluded.query,
         title = excluded.title,
         summary = excluded.summary,
         url = excluded.url,
         synced_at = excluded.synced_at`
    );
    const logSync = db.prepare(
      `INSERT INTO sync_runs (source, query, synced_at, result_count)
       VALUES (?, ?, ?, ?)`
    );

    const resultCountBySource = new Map();
    for (const entry of entries) {
      upsert.run(
        entry.source,
        entry.externalId,
        query,
        truncateText(entry.title, 240),
        truncateText(entry.summary, 900),
        entry.url,
        syncedAt
      );
      resultCountBySource.set(entry.source, (resultCountBySource.get(entry.source) || 0) + 1);
    }

    for (const [source, resultCount] of resultCountBySource.entries()) {
      logSync.run(source, query, syncedAt, resultCount);
    }
  });
}

export function rememberUserNote(config, note, title = "User note") {
  const entry = {
    kind: "note",
    title: truncateText(title, 120) || "User note",
    content: truncateText(note, config.memory?.maxStoredCharacters ?? 4000),
    sourcePath: null,
    createdAt: nowIso()
  };

  withDb(config, (db) => {
    db.prepare(
      `INSERT INTO user_memories (kind, title, content, source_path, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(entry.kind, entry.title, entry.content, entry.sourcePath, entry.createdAt);
  });

  return entry;
}

export function saveWorkspaceMemory(
  config,
  { kind = "note", title = "Workspace note", content = "", sourcePath = null }
) {
  const entry = {
    kind: truncateText(kind, 40) || "note",
    title: truncateText(title, 120) || "Workspace note",
    content: truncateText(content, config.memory?.maxStoredCharacters ?? 4000),
    sourcePath: sourcePath ? path.resolve(process.cwd(), sourcePath) : null,
    createdAt: nowIso()
  };

  withDb(config, (db) => {
    db.prepare(
      `INSERT INTO user_memories (kind, title, content, source_path, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(entry.kind, entry.title, entry.content, entry.sourcePath, entry.createdAt);
  });

  return entry;
}

export function listUserMemories(config, { kind = "", limit = 20 } = {}) {
  return withDb(config, (db) => {
    if (kind) {
      return db
        .prepare(
          `SELECT id, kind, title, content, source_path AS sourcePath, created_at AS createdAt
           FROM user_memories
           WHERE kind = ?
           ORDER BY id DESC
           LIMIT ?`
        )
        .all(kind, limit);
    }

    return db
      .prepare(
        `SELECT id, kind, title, content, source_path AS sourcePath, created_at AS createdAt
         FROM user_memories
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(limit);
  });
}

export function findRelevantMemories(config, query, { limit = 6 } = {}) {
  const terms = String(query || "")
    .toLowerCase()
    .split(/[^a-z0-9_./-]+/)
    .filter(Boolean)
    .slice(0, 10);

  if (!terms.length) {
    return listUserMemories(config, { limit });
  }

  return listUserMemories(config, { limit: 60 })
    .map((row) => {
      const haystack = `${row.kind} ${row.title} ${row.content}`.toLowerCase();
      let score = 0;

      for (const term of terms) {
        if (haystack.includes(term)) {
          score += 1;
        }
      }

      return { ...row, score };
    })
    .filter((row) => row.score > 0)
    .sort((left, right) => right.score - left.score || right.id - left.id)
    .slice(0, limit);
}

export function rememberBehaviorSignal(
  config,
  {
    category,
    value,
    detail = "",
    preferenceKey = "",
    preferenceValue = "",
    weight = 1
  }
) {
  const entry = {
    category: truncateText(String(category || "interaction"), 80),
    value: truncateText(String(value || "unknown"), 160),
    detail: truncateText(String(detail || ""), config.memory?.maxStoredCharacters ?? 4000),
    preferenceKey: truncateText(String(preferenceKey || ""), 80),
    preferenceValue: truncateText(String(preferenceValue || ""), 160),
    weight: Number.isFinite(weight) ? weight : 1,
    createdAt: nowIso()
  };

  withDb(config, (db) => {
    db.prepare(
      `INSERT INTO behavior_events (category, value, detail, created_at)
       VALUES (?, ?, ?, ?)`
    ).run(entry.category, entry.value, entry.detail || null, entry.createdAt);

    if (entry.preferenceKey && entry.preferenceValue) {
      db.prepare(
        `INSERT INTO behavior_preferences (pref_key, pref_value, weight, sample_count, last_seen_at)
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT(pref_key, pref_value) DO UPDATE SET
           weight = behavior_preferences.weight + excluded.weight,
           sample_count = behavior_preferences.sample_count + 1,
           last_seen_at = excluded.last_seen_at`
      ).run(
        entry.preferenceKey,
        entry.preferenceValue,
        entry.weight,
        entry.createdAt
      );
    }
  });

  return entry;
}

export function getBehaviorSummary(config) {
  return withDb(config, (db) => {
    const recentEvents = db
      .prepare(
        `SELECT category, value, detail, created_at
         FROM behavior_events
         ORDER BY id DESC
         LIMIT 6`
      )
      .all();

    const topPreferences = pickTopPreferences(
      db
        .prepare(
          `SELECT pref_key, pref_value, weight, sample_count, last_seen_at
           FROM behavior_preferences
           ORDER BY weight DESC, sample_count DESC, last_seen_at DESC`
        )
        .all(),
      5
    );

    return {
      eventCount: db.prepare("SELECT COUNT(*) AS value FROM behavior_events").get()?.value ?? 0,
      preferenceCount:
        db.prepare("SELECT COUNT(*) AS value FROM behavior_preferences").get()?.value ?? 0,
      recentEvents,
      topPreferences
    };
  });
}

export function renderBehaviorSummary(summary) {
  const lines = [
    `Behavior events: ${summary.eventCount}`,
    `Behavior preferences: ${summary.preferenceCount}`
  ];

  if (summary.topPreferences.length) {
    lines.push("");
    lines.push("Top learned app preferences:");
    lines.push(
      summary.topPreferences
        .map(
          (row, index) =>
            `${index + 1}. ${formatBehaviorKey(row.pref_key)} -> ${row.pref_value} (${row.sample_count} samples)`
        )
        .join("\n")
    );
  }

  if (summary.recentEvents.length) {
    lines.push("");
    lines.push("Recent app behavior:");
    lines.push(
      summary.recentEvents
        .map((row, index) => {
          const detail = row.detail ? ` | ${truncateText(row.detail, 90)}` : "";
          return `${index + 1}. ${row.category}: ${row.value}${detail}`;
        })
        .join("\n")
    );
  }

  return lines.join("\n");
}

export function rememberUserFile(config, inputPath) {
  const resolvedPath = path.resolve(process.cwd(), inputPath);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`File not found: ${resolvedPath}`);
  }

  const allowed = new Set([
    ".txt",
    ".md",
    ".json",
    ".yaml",
    ".yml",
    ".ini",
    ".cfg",
    ".ps1",
    ".js",
    ".mjs",
    ".cjs",
    ".ts",
    ".cs",
    ".log"
  ]);

  const extension = path.extname(resolvedPath).toLowerCase();
  if (!allowed.has(extension)) {
    throw new Error(
      `Unsupported file type ${extension || "<none>"}. Use a text-based file or add a note instead.`
    );
  }

  const raw = fs.readFileSync(resolvedPath, "utf8");
  const content = truncateText(raw, config.memory?.maxStoredCharacters ?? 4000);
  const entry = {
    kind: "file",
    title: path.basename(resolvedPath),
    content,
    sourcePath: resolvedPath,
    createdAt: nowIso()
  };

  withDb(config, (db) => {
    db.prepare(
      `INSERT INTO user_memories (kind, title, content, source_path, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(entry.kind, entry.title, entry.content, entry.sourcePath, entry.createdAt);
  });

  return entry;
}

export function rememberVisionObservation(config, { imagePath, summary }) {
  const resolvedPath = path.resolve(process.cwd(), imagePath);
  const entry = {
    kind: "vision",
    title: `Vision: ${path.basename(resolvedPath)}`,
    content: truncateText(summary, config.memory?.maxStoredCharacters ?? 4000),
    sourcePath: resolvedPath,
    createdAt: nowIso()
  };

  withDb(config, (db) => {
    db.prepare(
      `INSERT INTO user_memories (kind, title, content, source_path, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(entry.kind, entry.title, entry.content, entry.sourcePath, entry.createdAt);
  });

  return entry;
}

export function recordTaskLearning(config, { task, contenders, judgement }) {
  const winner = contenders.find((contender) => contender.brain_id === judgement.winnerBrainId);
  const loser = contenders.find((contender) => contender.brain_id === judgement.loserBrainId);

  if (!winner || !loser) {
    return;
  }

  const winnerLesson = truncateText(
    `${winner.brain_id} won because ${judgement.biasReason}. Keep leaning into: ${winner.why_judge_should_pick_me}.`,
    360
  );
  const loserLesson = truncateText(
    `${loser.brain_id} lost because ${judgement.biasReason}. Improve by being more concrete, honest, and directly executable.`,
    360
  );
  const sharedLesson = truncateText(
    `${winner.brain_id} beat ${loser.brain_id} on "${task}" because ${judgement.biasReason}.`,
    360
  );

  withDb(config, (db) => {
    const insertBrainLesson = db.prepare(
      `INSERT INTO brain_lessons (brain_id, peer_brain_id, lesson_type, lesson, task, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insertSharedLesson = db.prepare(
      `INSERT INTO shared_lessons (lesson, task, created_at)
       VALUES (?, ?, ?)`
    );

    const createdAt = nowIso();
    insertBrainLesson.run(winner.brain_id, loser.brain_id, "winner", winnerLesson, task, createdAt);
    insertBrainLesson.run(loser.brain_id, winner.brain_id, "loser", loserLesson, task, createdAt);
    insertSharedLesson.run(sharedLesson, task, createdAt);
  });
}

export function buildPromptMemoryContext(config, { brainId, publicKnowledgeEntries = [] }) {
  return withDb(config, (db) => {
    const lessonLimit = config.memory?.maxPromptLessons ?? 3;
    const userLimit = config.memory?.maxPromptUserMemories ?? 3;
    const knowledgeLimit = config.memory?.maxPromptKnowledge ?? 4;
    const behaviorLimit = config.memory?.maxPromptBehaviorPreferences ?? 4;

    const personalLessons = db
      .prepare(
        `SELECT lesson
         FROM brain_lessons
         WHERE brain_id = ?
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(brainId, lessonLimit);

    const sharedLessons = db
      .prepare(
        `SELECT lesson
         FROM shared_lessons
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(lessonLimit);

    const userMemories = db
      .prepare(
        `SELECT title, content
         FROM user_memories
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(userLimit);

    const behaviorPreferences = pickTopPreferences(
      db
        .prepare(
          `SELECT pref_key, pref_value, sample_count, last_seen_at
           FROM behavior_preferences
           ORDER BY weight DESC, sample_count DESC, last_seen_at DESC`
        )
        .all(),
      behaviorLimit
    );

    const recentKnowledge =
      publicKnowledgeEntries.length > 0
        ? publicKnowledgeEntries.slice(0, knowledgeLimit)
        : db
            .prepare(
              `SELECT source, title, summary, url
               FROM public_knowledge
               ORDER BY id DESC
               LIMIT ?`
            )
            .all(knowledgeLimit);

    const sections = [];

    if (personalLessons.length) {
      sections.push(
        `Recent ${brainId} lessons:\n${personalLessons
          .map((row, index) => `${index + 1}. ${row.lesson}`)
          .join("\n")}`
      );
    }

    if (sharedLessons.length) {
      sections.push(
        `Shared lessons from previous rounds:\n${sharedLessons
          .map((row, index) => `${index + 1}. ${row.lesson}`)
          .join("\n")}`
      );
    }

    if (userMemories.length) {
      sections.push(`User-approved local memory:\n${formatMemories(userMemories)}`);
    }

    if (behaviorPreferences.length) {
      sections.push(
        `Observed Helix app behavior:\n${behaviorPreferences
          .map(
            (row, index) =>
              `${index + 1}. ${formatBehaviorKey(row.pref_key)} -> ${row.pref_value} (${row.sample_count} samples)`
          )
          .join("\n")}`
      );
    }

    if (recentKnowledge.length) {
      sections.push(
        `Public knowledge available now:\n${recentKnowledge
          .map(
            (row, index) =>
              `${index + 1}. [${row.source}] ${row.title}: ${truncateText(row.summary, 140)} (${row.url})`
          )
          .join("\n")}`
      );
    }

    return sections.join("\n\n");
  });
}
