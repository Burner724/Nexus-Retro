import { startTransition, useEffect, useEffectEvent, useState } from "react";
import { toast } from "sonner";
import { actionTiles, buildRuntime, initialBootstrap } from "./dashboard-data.js";
import { useShellStore } from "./stores/use-shell-store.js";

let messageSeed = 0;

function createMessage(role, text, meta) {
  messageSeed += 1;
  return {
    id: `message-${messageSeed}`,
    role,
    text,
    meta
  };
}

function renderActionMessage(result, fallback) {
  const parts = [];

  if (result?.summary) parts.push(result.summary);
  if (result?.detail && result.detail !== result.summary) parts.push(result.detail);

  return parts.join("\n\n") || fallback;
}

function createInitialMessages() {
  return [createMessage("helix", "Helix AI is online.", "Bridge ready")];
}

export function useDashboardState() {
  const [bootstrap, setBootstrap] = useState(initialBootstrap);
  const [status, setStatus] = useState({ busy: false, text: "Starting", route: "Booting" });
  const [runtime, setRuntime] = useState(buildRuntime(initialBootstrap));
  const [messages, setMessages] = useState(createInitialMessages);
  const [consoleLines, setConsoleLines] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [learnNote, setLearnNote] = useState("");
  const [activeWork, setActiveWork] = useState("");
  const [introProgress, setIntroProgress] = useState(0);
  const [specs, setSpecs] = useState(null);
  const [specsLoading, setSpecsLoading] = useState(false);
  const [specsError, setSpecsError] = useState("");
  const activePortal = useShellStore((state) => state.activePortal);
  const setActivePortal = useShellStore((state) => state.setActivePortal);

  const introDurationMs = Number(bootstrap.startup?.introDurationMs || initialBootstrap.startup.introDurationMs || 180);

  useEffect(() => {
    if (introDurationMs <= 0) {
      setIntroProgress(100);
      return undefined;
    }

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      setIntroProgress(Math.min(100, Math.round((elapsed / introDurationMs) * 100)));
      if (elapsed >= introDurationMs) {
        window.clearInterval(timer);
      }
    }, 30);

    return () => {
      window.clearInterval(timer);
    };
  }, [introDurationMs]);

  const pushMessage = useEffectEvent((role, text, meta) => {
    startTransition(() => {
      setMessages((current) => [...current, createMessage(role, text, meta)]);
    });
  });

  const handleConsole = useEffectEvent((entry) => {
    startTransition(() => {
      setConsoleLines((current) => [...current.slice(-119), entry]);
    });
  });

  const handleStatus = useEffectEvent((entry) => {
    startTransition(() => {
      setStatus(entry);
    });
  });

  const bootstrapUi = useEffectEvent(async (cancelled) => {
    if (!window.helix) {
      if (!cancelled()) {
        setStatus({ busy: false, text: "Bridge missing", route: "Renderer only" });
        setMessages([createMessage("helix", "The Electron bridge is missing.", "Startup error")]);
        toast.error("Electron bridge is missing.");
      }
      return;
    }

    const payload = await window.helix.getBootstrap();
    if (cancelled()) return;

    startTransition(() => {
      setBootstrap(payload);
      setRuntime((current) => ({ ...current, ...buildRuntime(payload) }));
      setStatus({ busy: false, text: payload.statusText, route: payload.route });
      setMessages([createMessage("helix", "Command deck ready.", "Electron bridge")]);
    });
  });

  const loadSpecs = useEffectEvent(async (options = {}) => {
    const { notify = false, silent = false } = options;

    if (!window.helix) {
      const message = "Electron bridge missing.";
      setSpecsError(message);
      if (!silent) {
        toast.error(message);
      }
      return;
    }

    setSpecsLoading(true);

    try {
      const snapshot = await window.helix.getSpecs();
      startTransition(() => {
        setSpecs(snapshot);
        setSpecsError("");
      });
      if (notify) {
        toast.success("Specs refreshed.");
      }
    } catch (error) {
      startTransition(() => {
        setSpecsError(error.message);
      });
      if (!silent) {
        toast.error(error.message);
      }
    } finally {
      setSpecsLoading(false);
    }
  });

  useEffect(() => {
    let isCancelled = false;
    let releaseConsole = () => {};
    let releaseStatus = () => {};

    bootstrapUi(() => isCancelled).catch((error) => {
      if (isCancelled) return;

      setStatus({ busy: false, text: "Startup failed", route: "Check console" });
      setMessages([createMessage("helix", error.message, "Startup error")]);
      toast.error(error.message);
    });

    if (window.helix) {
      releaseConsole = window.helix.onConsole((entry) => {
        if (!isCancelled) handleConsole(entry);
      });
      releaseStatus = window.helix.onStatus((entry) => {
        if (!isCancelled) handleStatus(entry);
      });
    }

    return () => {
      isCancelled = true;
      releaseConsole();
      releaseStatus();
    };
  }, []);

  useEffect(() => {
    if (activePortal !== "specs") return undefined;

    loadSpecs({ silent: true });
    const timer = window.setInterval(() => {
      loadSpecs({ silent: true });
    }, 5000);

    return () => {
      window.clearInterval(timer);
    };
  }, [activePortal, loadSpecs]);

  function activatePortal(portalId) {
    setActivePortal(portalId);

    if (portalId === "specs") {
      loadSpecs({ silent: true });
    }
  }

  async function sendChat() {
    const message = chatInput.trim();
    if (!message) return;
    if (!window.helix) {
      toast.error("Electron bridge is missing.");
      return;
    }

    const history = messages
      .filter((entry) => entry.role === "helix" || entry.role === "user")
      .map((entry) => ({ role: entry.role === "helix" ? "Helix" : "User", text: entry.text }));

    setActivePortal("chat");
    setActiveWork("chat");
    pushMessage("user", message, runtime.execute ? "Execute" : "Plan");
    setChatInput("");

    try {
      const result = await window.helix.sendChat({
        message,
        history: [...history, { role: "User", text: message }],
        ...runtime
      });

      pushMessage("helix", result.answer, result.meta || "Reply");
    } catch (error) {
      pushMessage("helix", error.message, "Error");
      toast.error(error.message);
    } finally {
      setActiveWork("");
    }
  }

  async function appendResult(action, promiseFactory, options = {}) {
    if (!window.helix) {
      toast.error("Electron bridge is missing.");
      return;
    }

    if (options.portal) {
      setActivePortal(options.portal);
    }

    setActiveWork(action);

    try {
      const result = await promiseFactory();
      if (result) {
        pushMessage("helix", renderActionMessage(result, `${action} complete.`), options.meta || action);
      }
      if (options.clearNote) {
        setLearnNote("");
      }
      if (options.successText) {
        toast.success(options.successText);
      }
    } catch (error) {
      pushMessage("helix", error.message, `${action} failed`);
      toast.error(error.message);
    } finally {
      setActiveWork("");
    }
  }

  function runAction(actionId) {
    const action = actionTiles.find((entry) => entry.id === actionId);
    if (!action) return Promise.resolve();

    return appendResult(
      action.id,
      () => window.helix.runAction({ action: action.id, topic: runtime.topic, ...runtime }),
      { portal: "tools", meta: action.label, successText: `${action.label} complete.` }
    );
  }

  function rememberNote() {
    return appendResult(
      "learning",
      () => window.helix.rememberNote({ title: "Behavior preference", note: learnNote, ...runtime }),
      {
        clearNote: true,
        portal: "learning",
        meta: "Memory",
        successText: "Preference saved."
      }
    );
  }

  function captureVisionScreen() {
    return appendResult(
      "screen",
      () => window.helix.captureVisionScreen(runtime),
      { portal: "learning", meta: "Vision", successText: "Screen captured." }
    );
  }

  function importVisionImage() {
    return appendResult(
      "vision",
      () => window.helix.importVisionImage(runtime),
      { portal: "learning", meta: "Vision", successText: "Image imported." }
    );
  }

  return {
    bootstrap,
    status,
    runtime,
    setRuntime,
    messages,
    consoleLines,
    chatInput,
    setChatInput,
    learnNote,
    setLearnNote,
    activeWork,
    introProgress,
    activePortal,
    activatePortal,
    sendChat,
    runAction,
    rememberNote,
    captureVisionScreen,
    importVisionImage,
    specs,
    specsLoading,
    specsError,
    refreshSpecs: () => loadSpecs({ notify: true })
  };
}
