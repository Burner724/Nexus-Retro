import path from "node:path";
import fs from "fs-extra";

export function createLogger({ filePath, onEntry }) {
  const entries = [];

  function write(level, scope, message, meta = null) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      scope,
      message,
      meta
    };

    entries.push(entry);
    if (entries.length > 200) {
      entries.shift();
    }

    const line = `[${entry.timestamp}] [${level.toUpperCase()}] [${scope}] ${message}${
      meta ? ` ${JSON.stringify(meta)}` : ""
    }\n`;

    try {
      fs.ensureDirSync(path.dirname(filePath));
      fs.appendFileSync(filePath, line, "utf8");
    } catch {
      // Logging should never crash the product.
    }

    if (typeof onEntry === "function") {
      onEntry(entry);
    }
  }

  function createScopedLogger(scope) {
    return {
      info(message, meta) {
        write("info", scope, message, meta);
      },
      warn(message, meta) {
        write("warn", scope, message, meta);
      },
      error(message, meta) {
        write("error", scope, message, meta);
      },
      child(childScope) {
        return createScopedLogger(`${scope}:${childScope}`);
      },
      list() {
        return [...entries];
      }
    };
  }

  return createScopedLogger("retro");
}
