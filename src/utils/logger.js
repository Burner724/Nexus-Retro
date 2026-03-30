/**
 * Renderer logging stays lightweight here on purpose.
 * It gives the UI a clear console trail without introducing another dependency.
 */
function write(level, scope, message, meta) {
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [Nexus Retro:${scope}] ${message}`;

  if (level === "error") {
    console.error(prefix, meta || "");
    return;
  }

  if (level === "warn") {
    console.warn(prefix, meta || "");
    return;
  }

  console.info(prefix, meta || "");
}

export function createRendererLogger(scope = "app") {
  return {
    info(message, meta = null) {
      write("info", scope, message, meta);
    },
    warn(message, meta = null) {
      write("warn", scope, message, meta);
    },
    error(message, meta = null) {
      write("error", scope, message, meta);
    },
    child(childScope) {
      return createRendererLogger(`${scope}:${childScope}`);
    }
  };
}
