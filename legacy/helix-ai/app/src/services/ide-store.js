import { create } from "zustand";
import { toast } from "sonner";
import { ideApi } from "./ide-api.js";

const STAGE_ORDER = ["planning", "building", "reviewing", "final"];
const STAGE_LABELS = {
  planning: "Planning",
  building: "Building",
  reviewing: "Reviewing",
  final: "Final"
};

let initializePromise = null;
let bridgeBound = false;

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function createStages() {
  return STAGE_ORDER.map((stage) => ({
    stage,
    label: STAGE_LABELS[stage],
    status: "idle",
    summary: "",
    details: [],
    updatedAt: null
  }));
}

function appendLimited(items, entry, limit = 240) {
  return [...items, entry].slice(-limit);
}

function normalizeMemoryEntries(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (Array.isArray(value?.entries)) {
    return value.entries;
  }

  return [];
}

function buildChatArenaSummary(bootstrap) {
  const chatBrains = Array.isArray(bootstrap?.chatBrains) ? bootstrap.chatBrains : [];
  const contenders = chatBrains
    .filter((brain) => brain.role === "contender")
    .map((brain) => brain.label)
    .slice(0, 2);
  const judge = chatBrains.find((brain) => brain.role === "judge");
  const leader = bootstrap?.scoreboard?.leader;
  const arenaLine =
    contenders.length === 2 && judge
      ? `${contenders[0]} and ${contenders[1]} draft answers. ${judge.label} judges the best one.`
      : "Two contenders draft answers and a judge picks the best one.";

  return leader ? `${arenaLine} Current high score: ${leader.label} ${leader.score}.` : arenaLine;
}

function createChatMessage(role, content, meta = "", options = {}) {
  return {
    id: createId("chat"),
    role: role === "assistant" ? "assistant" : "user",
    content: String(content || "").trim(),
    meta: String(meta || "").trim(),
    timestamp: options.timestamp || new Date().toISOString(),
    includeInHistory: options.includeInHistory !== false
  };
}

function buildChatHistory(messages, limit = 10) {
  return (Array.isArray(messages) ? messages : [])
    .filter(
      (entry) =>
        entry?.includeInHistory !== false &&
        (entry?.role === "assistant" || entry?.role === "user") &&
        String(entry?.content || "").trim()
    )
    .slice(-limit)
    .map((entry) => ({
      role: entry.role,
      text: entry.content
    }));
}

function buildLegacyWelcomeMessage(bootstrap) {
  const projectName = bootstrap?.projectName || "Helix AI";
  const workspaceName = bootstrap?.workspace?.rootName || "workspace";
  const runtimeMode = bootstrap?.runtime?.mode ? String(bootstrap.runtime.mode).toUpperCase() : "";

  return createChatMessage(
    "assistant",
    `${projectName} chat is live for questions, explanations, and planning. Use the terminal below for commands only.`,
    [workspaceName, runtimeMode].filter(Boolean).join(" • "),
    { includeInHistory: false }
  );
}

function buildLegacyChatWelcomeMessage(bootstrap) {
  const projectName = bootstrap?.projectName || "Helix AI";
  const workspaceName = bootstrap?.workspace?.rootName || "workspace";
  const runtimeMode = bootstrap?.runtime?.mode ? String(bootstrap.runtime.mode).toUpperCase() : "";

  return createChatMessage(
    "assistant",
    `${projectName} chat is live for questions, explanations, and planning. Use the terminal below for commands only.`,
    [workspaceName, runtimeMode].filter(Boolean).join(" | "),
    { includeInHistory: false }
  );
}

function buildWelcomeMessage(bootstrap) {
  const projectName = bootstrap?.projectName || "Helix AI";
  const workspaceName = bootstrap?.workspace?.rootName || "workspace";
  const runtimeMode = bootstrap?.runtime?.mode ? String(bootstrap.runtime.mode).toUpperCase() : "";

  return createChatMessage(
    "assistant",
    `${projectName} chat is live. ${buildChatArenaSummary(bootstrap)} Use the terminal below for commands only.`,
    [workspaceName, runtimeMode, "permanent scoreboard"].filter(Boolean).join(" | "),
    { includeInHistory: false }
  );
}

function buildChatWelcomeMessage(bootstrap) {
  const projectName = bootstrap?.projectName || "Helix AI";
  const workspaceName = bootstrap?.workspace?.rootName || "workspace";
  const runtimeMode = bootstrap?.runtime?.mode ? String(bootstrap.runtime.mode).toUpperCase() : "";

  return createChatMessage(
    "assistant",
    `${projectName} chat is live. ${buildChatArenaSummary(bootstrap)} Use the terminal below for commands only.`,
    [workspaceName, runtimeMode, "permanent scoreboard"].filter(Boolean).join(" | "),
    { includeInHistory: false }
  );
}

function createProblem(message, source = "runtime", severity = "error") {
  return {
    id: createId("problem"),
    source,
    severity,
    message: String(message || "").trim()
  };
}

function normalizeLogEntry(entry) {
  return {
    id: createId("log"),
    level: entry?.level || "system",
    message: String(entry?.message || "").trim(),
    timestamp: entry?.timestamp || new Date().toISOString()
  };
}

function normalizeTerminalEntry(entry) {
  return {
    id: createId("term"),
    type: entry?.type || "output",
    commandId: entry?.commandId || "",
    command: entry?.command || "",
    text: String(entry?.text || ""),
    code: entry?.code,
    failed: Boolean(entry?.failed),
    timestamp: entry?.timestamp || new Date().toISOString()
  };
}

function getActiveTab(state) {
  return state.openTabs.find((tab) => tab.path === state.activePath) || null;
}

function mergeStageEntry(stages, entry) {
  const targetIndex = STAGE_ORDER.indexOf(entry?.stage);
  if (targetIndex === -1) {
    return stages;
  }

  return stages.map((stage, index) => {
    if (index < targetIndex && stage.status === "running") {
      return { ...stage, status: "completed" };
    }

    if (stage.stage !== entry.stage) {
      return stage;
    }

    return {
      ...stage,
      status: entry?.status || stage.status,
      summary: String(entry?.summary || ""),
      details: Array.isArray(entry?.details) ? entry.details.slice(0, 5) : [],
      updatedAt: Date.now()
    };
  });
}

function updateTab(tabs, path, updater) {
  return tabs.map((tab) => (tab.path === path ? updater(tab) : tab));
}

function upsertTab(tabs, incoming) {
  const existing = tabs.find((tab) => tab.path === incoming.path);
  if (!existing) {
    return [...tabs, incoming];
  }

  return tabs.map((tab) => (tab.path === incoming.path ? { ...tab, ...incoming } : tab));
}

function dedupeProblems(problems) {
  const seen = new Set();
  return problems.filter((problem) => {
    const key = `${problem.source}:${problem.severity}:${problem.message}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function buildProblemsFromResult(result) {
  const nextProblems = [];

  for (const finding of result?.critic?.findings || []) {
    if (String(finding || "").trim()) {
      nextProblems.push(createProblem(finding, "critic", "warning"));
    }
  }

  if (result?.commandResult?.failed) {
    nextProblems.push(
      createProblem(`Command failed with exit code ${result.commandResult.code}.`, "terminal", "error")
    );
  }

  return dedupeProblems(nextProblems);
}

function nextRunningCommands(current, entry) {
  if (!entry.commandId) {
    return current;
  }

  if (entry.type === "start") {
    return current.includes(entry.commandId) ? current : [...current, entry.commandId];
  }

  if (entry.type === "exit") {
    return current.filter((commandId) => commandId !== entry.commandId);
  }

  return current;
}

function summarizeTask(action, task) {
  const trimmed = String(task || "").trim();
  if (trimmed) {
    return trimmed;
  }

  return `${String(action || "build").replace(/-/g, " ")} current workspace`;
}

function summarizeCommandFailure(result, bootstrap) {
  const output = [result?.stderr, result?.stdout]
    .map((value) => String(value || "").trim())
    .find(Boolean);

  if (output) {
    const firstLine = output.split(/\r?\n/).find((line) => line.trim()) || output;
    return `Command failed: ${firstLine.trim()}`;
  }

  if (
    bootstrap &&
    bootstrap.hasPackageManifest === false &&
    /^(npm|pnpm|yarn|bun)(\s|$)/i.test(String(result?.command || "").trim())
  ) {
    return "Package-manager scripts are unavailable in the packaged Helix runtime. Use PowerShell commands or Helix actions instead.";
  }

  return `Command failed with exit code ${result?.code ?? 1}.`;
}

function ensureBridge(set, get) {
  if (bridgeBound) {
    return;
  }

  bridgeBound = true;

  ideApi.onStage((entry) => {
    set((state) => ({
      stages: mergeStageEntry(state.stages, entry),
      modelStatus:
        entry?.stage === "final" && entry?.status === "completed"
          ? "idle"
          : entry?.status === "running"
            ? "running"
            : state.modelStatus
    }));
  });

  ideApi.onLog((entry) => {
    const logEntry = normalizeLogEntry(entry);

    set((state) => {
      const nextProblems =
        logEntry.level === "error"
          ? dedupeProblems([...state.problems, createProblem(logEntry.message, "runtime", "error")])
          : state.problems;

      return {
        logs: appendLimited(state.logs, logEntry, 320),
        modelStatus: logEntry.level === "error" ? "error" : state.modelStatus,
        bottomPanel: logEntry.level === "error" ? "problems" : state.bottomPanel,
        problems: nextProblems
      };
    });
  });

  ideApi.onTerminal((entry) => {
    const terminalEntry = normalizeTerminalEntry(entry);

    set((state) => ({
      terminalEvents: appendLimited(state.terminalEvents, terminalEntry, 800),
      runningCommands: nextRunningCommands(state.runningCommands, terminalEntry),
      modelStatus:
        terminalEntry.type === "start"
          ? "running"
          : terminalEntry.type === "exit" && state.runningCommands.length <= 1
            ? "idle"
            : state.modelStatus
    }));
  });
}

export const useIdeStore = create((set, get) => ({
  initializing: false,
  hydrated: false,
  bootError: "",
  bootstrap: null,
  workspaceTree: [],
  workspaceSnapshot: null,
  openTabs: [],
  activePath: "",
  leftPanel: "files",
  rightPanel: "helix",
  bottomPanel: "terminal",
  uiMode: "chat",
  chatInput: "",
  chatBusy: false,
  chatMessages: [],
  scoreboard: null,
  taskInput: "",
  commandInput: "npm run build:ui",
  searchQuery: "",
  searchResults: [],
  searchLoading: false,
  memoryEntries: [],
  memoryDraftTitle: "",
  memoryDraftContent: "",
  systemSnapshot: null,
  systemHistory: [],
  systemLoading: false,
  logs: [],
  terminalEvents: [],
  runningCommands: [],
  taskHistory: [],
  currentResult: null,
  currentTask: null,
  stages: createStages(),
  problems: [],
  modelStatus: "idle",
  runtimeFlags: {
    online: true,
    execute: false,
    mode: "local",
    remoteHost: ""
  },

  setLeftPanel: (leftPanel) => set({ leftPanel }),
  setRightPanel: (rightPanel) => set({ rightPanel }),
  setBottomPanel: (bottomPanel) => set({ bottomPanel }),
  setUiMode: (uiMode) => set({ uiMode }),
  setChatInput: (chatInput) => set({ chatInput }),
  setTaskInput: (taskInput) => set({ taskInput }),
  setCommandInput: (commandInput) => set({ commandInput }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setMemoryDraftTitle: (memoryDraftTitle) => set({ memoryDraftTitle }),
  setMemoryDraftContent: (memoryDraftContent) => set({ memoryDraftContent }),
  updateRuntimeFlag: (key, value) =>
    set((state) => ({
      runtimeFlags: {
        ...state.runtimeFlags,
        [key]: value
      }
    })),

  initialize: async () => {
    if (get().hydrated) {
      return;
    }

    if (initializePromise) {
      return initializePromise;
    }

    ensureBridge(set, get);

    set({
      initializing: true,
      bootError: "",
      stages: createStages()
    });

    initializePromise = (async () => {
      try {
        const bootstrap = await ideApi.getBootstrap();

        set({
          bootstrap,
          chatMessages: get().chatMessages.length
            ? get().chatMessages
            : [buildChatWelcomeMessage(bootstrap)],
          memoryEntries: normalizeMemoryEntries(bootstrap.memoryEntries || bootstrap.memory),
          scoreboard: bootstrap.scoreboard || get().scoreboard,
          workspaceSnapshot: bootstrap.workspace || null,
          commandInput: bootstrap.preferredCommand || "Get-ChildItem .",
          runtimeFlags: {
            ...get().runtimeFlags,
            ...(bootstrap.runtime || {})
          }
        });

        const workspace = await ideApi.listWorkspace({ depth: 4 });
        set({
          workspaceTree: workspace.tree || [],
          workspaceSnapshot: workspace.snapshot || bootstrap.workspace || null,
          hydrated: true,
          initializing: false
        });

        if (bootstrap.initialFile) {
          await get().openFile(bootstrap.initialFile, { silent: true });
        }

        window.setTimeout(() => {
          void get().refreshSystem();
        }, 120);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to boot Helix AI.";
        set({
          initializing: false,
          bootError: message,
          modelStatus: "error"
        });
        toast.error(message);
      } finally {
        initializePromise = null;
      }
    })();

    return initializePromise;
  },

  refreshWorkspace: async () => {
    try {
      const workspace = await ideApi.listWorkspace({ depth: 4 });
      set({
        workspaceTree: workspace.tree || [],
        workspaceSnapshot: workspace.snapshot || null
      });
      return workspace;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to refresh the workspace.";
      toast.error(message);
      throw error;
    }
  },

  searchWorkspace: async (query) => {
    const trimmed = String(query || "").trim();

    if (!trimmed) {
      set({
        searchResults: [],
        searchLoading: false
      });
      return [];
    }

    set({ searchLoading: true });

    try {
      const results = await ideApi.search({ query: trimmed });
      set({
        searchResults: results || [],
        searchLoading: false
      });
      return results;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Search failed.";
      set({ searchLoading: false });
      toast.error(message);
      throw error;
    }
  },

  openFile: async (path, { focus = true, silent = false, refresh = false } = {}) => {
    const targetPath = String(path || "").trim();
    if (!targetPath) {
      return null;
    }

    const existing = get().openTabs.find((tab) => tab.path === targetPath);
    if (existing && !refresh && !existing.loading) {
      if (focus) {
        set({
          activePath: targetPath,
          leftPanel: "open"
        });
      }
      return existing;
    }

    set((state) => ({
      openTabs: upsertTab(state.openTabs, {
        path: targetPath,
        name: targetPath.split("/").pop() || targetPath,
        content: existing?.content || "",
        savedContent: existing?.savedContent || "",
        language: existing?.language || "plaintext",
        dirty: existing?.dirty || false,
        loading: true,
        error: ""
      }),
      activePath: focus ? targetPath : state.activePath || targetPath,
      leftPanel: "open"
    }));

    try {
      const file = await ideApi.openFile({ path: targetPath });
      set((state) => ({
        openTabs: updateTab(state.openTabs, targetPath, () => ({
          ...file,
          name: file.path.split("/").pop() || file.path,
          savedContent: file.content,
          dirty: false,
          loading: false,
          error: ""
        })),
        activePath: focus ? targetPath : state.activePath || targetPath
      }));
      return file;
    } catch (error) {
      const message = error instanceof Error ? error.message : `Failed to open ${targetPath}.`;
      set((state) => ({
        openTabs: updateTab(state.openTabs, targetPath, (tab) => ({
          ...tab,
          loading: false,
          error: message
        })),
        modelStatus: "error",
        problems: dedupeProblems([...state.problems, createProblem(message, targetPath, "error")])
      }));
      if (!silent) {
        toast.error(message);
      }
      throw error;
    }
  },

  activateTab: (path) => set({ activePath: path }),

  closeTab: (path) =>
    set((state) => {
      const remaining = state.openTabs.filter((tab) => tab.path !== path);
      const activePath =
        state.activePath !== path
          ? state.activePath
          : remaining[Math.max(0, remaining.length - 1)]?.path || "";

      return {
        openTabs: remaining,
        activePath
      };
    }),

  updateActiveContent: (content) =>
    set((state) => {
      const activeTab = getActiveTab(state);
      if (!activeTab) {
        return state;
      }

      return {
        openTabs: updateTab(state.openTabs, activeTab.path, (tab) => ({
          ...tab,
          content,
          dirty: content !== tab.savedContent
        }))
      };
    }),

  saveActiveFile: async () => {
    const activeTab = getActiveTab(get());

    return get().saveFile(activeTab?.path || "");
  },

  saveFile: async (path = "") => {
    const state = get();
    const targetPath = String(path || state.activePath || "").trim();
    const activeTab = state.openTabs.find((tab) => tab.path === targetPath) || null;

    if (!activeTab) {
      return null;
    }

    try {
      const saved = await ideApi.saveFile({
        path: activeTab.path,
        content: activeTab.content
      });

      set((current) => ({
        openTabs: updateTab(current.openTabs, activeTab.path, (tab) => ({
          ...tab,
          ...saved,
          name: saved.path.split("/").pop() || saved.path,
          savedContent: activeTab.content,
          content: activeTab.content,
          dirty: false,
          error: ""
        }))
      }));

      toast.success(`Saved ${activeTab.name || activeTab.path}`);
      return saved;
    } catch (error) {
      const message = error instanceof Error ? error.message : `Failed to save ${activeTab.path}.`;
      toast.error(message);
      throw error;
    }
  },

  reloadActiveFile: async () => {
    const activePath = get().activePath;
    if (!activePath) {
      return null;
    }

    return get().openFile(activePath, { refresh: true, focus: true });
  },

  sendChatMessage: async (messageText = "") => {
    const state = get();
    const usingDraft = !String(messageText || "").trim();
    const message = String(messageText || state.chatInput || "").trim();

    if (!message) {
      toast.error("Write a message for Helix first.");
      return null;
    }

    if (state.chatBusy) {
      return null;
    }

    const userMessage = createChatMessage("user", message);

    set((current) => ({
      chatBusy: true,
      chatInput: usingDraft ? "" : current.chatInput,
      chatMessages: appendLimited(current.chatMessages, userMessage, 120),
      uiMode: "chat",
      leftPanel: "chats",
      modelStatus: "running"
    }));

    try {
      const result = await ideApi.sendChat({
        message,
        history: buildChatHistory(state.chatMessages),
        ...state.runtimeFlags
      });

      const assistantMessage = createChatMessage(
        "assistant",
        result?.answer || "Helix returned an empty response.",
        result?.meta || ""
      );

      set((current) => ({
        chatBusy: false,
        chatMessages: appendLimited(current.chatMessages, assistantMessage, 120),
        scoreboard: result?.scoreboard || current.scoreboard,
        modelStatus: current.runningCommands.length ? "running" : "idle"
      }));

      return result;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Helix could not answer that chat request.";

      set((current) => ({
        chatBusy: false,
        modelStatus: "error",
        chatMessages: appendLimited(
          current.chatMessages,
          createChatMessage("assistant", message, "chat error", { includeInHistory: false }),
          120
        ),
        problems: dedupeProblems([...current.problems, createProblem(message, "chat", "error")])
      }));
      toast.error(message);
      throw error;
    }
  },

  refreshMemory: async () => {
    try {
      const memoryEntries = await ideApi.getMemory({ limit: 18 });
      const normalizedEntries = normalizeMemoryEntries(memoryEntries);
      set({ memoryEntries: normalizedEntries });
      return normalizedEntries;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to refresh memory.";
      toast.error(message);
      throw error;
    }
  },

  saveMemory: async () => {
    const { memoryDraftTitle, memoryDraftContent, activePath } = get();
    const content = String(memoryDraftContent || "").trim();
    if (!content) {
      toast.error("Write a memory note first.");
      return null;
    }

    try {
      await ideApi.saveMemory({
        kind: "note",
        title: String(memoryDraftTitle || "").trim() || "Helix note",
        content,
        sourcePath: activePath || null
      });

      set({
        memoryDraftTitle: "",
        memoryDraftContent: ""
      });

      await get().refreshMemory();
      toast.success("Saved to Helix memory.");
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save memory.";
      toast.error(message);
      throw error;
    }
  },

  refreshSystem: async () => {
    set({ systemLoading: true });

    try {
      const systemSnapshot = await ideApi.getSystem();
      set((state) => ({
        systemSnapshot,
        systemLoading: false,
        systemHistory: appendLimited(
          state.systemHistory,
          {
            at: systemSnapshot?.at || new Date().toISOString(),
            cpu: Number.parseFloat(String(systemSnapshot?.cpuUsage || 0)) || 0,
            memory: Number.parseFloat(String(systemSnapshot?.memoryPercent || 0)) || 0
          },
          20
        )
      }));
      return systemSnapshot;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to refresh system status.";
      set({ systemLoading: false });
      toast.error(message);
      throw error;
    }
  },

  openSpecsWindow: async () => {
    try {
      await ideApi.openSpecsWindow();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Specs window is unavailable.";
      toast.error(message);
      throw error;
    }
  },

  runCommand: async (commandText = "") => {
    const command = String(commandText || get().commandInput || "").trim();
    if (!command) {
      toast.error("Enter a command to run.");
      return null;
    }

    set({
      bottomPanel: "terminal",
      modelStatus: "running"
    });

    try {
      const result = await ideApi.runCommand({ command });
      if (result?.failed) {
        const message = summarizeCommandFailure(result, get().bootstrap);
        set((state) => ({
          problems: dedupeProblems([
            ...state.problems,
            createProblem(message, "terminal", "error")
          ])
        }));
        toast.error(message);
      }
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Command failed to start.";
      set((state) => ({
        modelStatus: "error",
        bottomPanel: "problems",
        problems: dedupeProblems([...state.problems, createProblem(message, "terminal", "error")])
      }));
      toast.error(message);
      throw error;
    }
  },

  stopLatestCommand: async () => {
    const commandId = get().runningCommands.at(-1);
    if (!commandId) {
      return false;
    }

    const result = await ideApi.stopCommand({ commandId });
    if (result?.stopped) {
      toast.success("Stopped running command.");
    }
    return Boolean(result?.stopped);
  },

  runAction: async (action) => {
    const state = get();
    const activeTab = getActiveTab(state);
    const task = summarizeTask(action, state.taskInput);

    set({
      modelStatus: "running",
      currentTask: {
        id: createId("task"),
        action,
        task,
        startedAt: new Date().toISOString()
      },
      currentResult: null,
      problems: [],
      stages: createStages(),
      rightPanel: "helix",
      bottomPanel: action === "run-debug" ? "terminal" : state.bottomPanel
    });

    try {
      const result = await ideApi.runAction({
        action,
        task,
        flags: state.runtimeFlags,
        context: {
          currentFile: activeTab?.path || "",
          currentLanguage: activeTab?.language || "",
          draftContent: activeTab?.content || "",
          openFiles: state.openTabs.map((tab) => tab.path).slice(0, 10),
          selectedPaths: activeTab?.path ? [activeTab.path] : [],
          commandText: state.commandInput
        }
      });

      const nextProblems = buildProblemsFromResult(result);

      set((current) => ({
        currentResult: result,
        currentTask: current.currentTask
          ? {
              ...current.currentTask,
              finishedAt: new Date().toISOString()
            }
          : null,
        taskHistory: appendLimited(
          current.taskHistory,
          {
            id: createId("history"),
            action,
            task,
            finalSummary: result?.finalSummary || "",
            at: new Date().toISOString(),
            filesChanged: (result?.filesChanged || []).map((file) => file.path)
          },
          40
        ),
        problems: nextProblems,
        modelStatus: nextProblems.some((problem) => problem.severity === "error") ? "error" : "idle",
        bottomPanel: nextProblems.length ? "problems" : current.bottomPanel
      }));

      if (result?.filesChanged?.length) {
        await get().refreshWorkspace();

        for (const changedFile of result.filesChanged) {
          const isOpen = get().openTabs.some((tab) => tab.path === changedFile.path);
          await get().openFile(changedFile.path, {
            refresh: true,
            focus: !activeTab || changedFile.path === activeTab.path || !isOpen
          });
        }
      }

      await Promise.allSettled([get().refreshMemory(), get().refreshSystem()]);

      toast.success(`${action.replace(/-/g, " ")} complete`);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : `Helix could not ${action}.`;
      set((current) => ({
        currentResult: {
          finalSummary: message
        },
        modelStatus: "error",
        bottomPanel: "problems",
        problems: dedupeProblems([...current.problems, createProblem(message, "helix", "error")]),
        stages: mergeStageEntry(
          mergeStageEntry(createStages(), {
            stage: "planning",
            status: "completed",
            summary: "Started"
          }),
          {
            stage: "final",
            status: "completed",
            summary: message
          }
        )
      }));
      toast.error(message);
      throw error;
    }
  }
}));
