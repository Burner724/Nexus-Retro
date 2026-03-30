import { Suspense, lazy, useMemo } from "react";
import {
  Bot,
  Braces,
  Bug,
  ClipboardList,
  Hammer,
  MemoryStick,
  RefreshCw,
  Rocket,
  Save,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Wrench
} from "lucide-react";
import BrainStageTimeline from "@/brains/BrainStageTimeline.jsx";
import {
  ActionButton,
  EmptyState,
  SectionTitle,
  SidebarTabButton,
  StatMeter,
  StatusBadge,
  Surface,
  SurfaceHeader
} from "@/components/ide/chrome.jsx";
import { useIdeStore } from "@/services/ide-store.js";

const MarkdownContent = lazy(() => import("@/components/renderers/MarkdownContent.jsx"));

const rightTabs = [
  { id: "helix", label: "Helix", icon: Bot },
  { id: "tools", label: "Tools", icon: Wrench },
  { id: "status", label: "Status", icon: ShieldCheck },
  { id: "memory", label: "Memory", icon: MemoryStick }
];

const actionButtons = [
  { id: "plan", label: "Plan this", icon: ClipboardList },
  { id: "build", label: "Build this", icon: Hammer },
  { id: "fix", label: "Fix this", icon: Bug },
  { id: "improve", label: "Improve this", icon: Sparkles },
  { id: "explain", label: "Explain file", icon: Braces },
  { id: "refactor", label: "Refactor file", icon: ScanSearch },
  { id: "run-debug", label: "Run and debug", icon: TerminalSquare }
];

function toneForModelStatus(status) {
  if (status === "error") {
    return "danger";
  }

  if (status === "running") {
    return "accent";
  }

  return "neutral";
}

export default function RightSidebar() {
  const bootstrap = useIdeStore((state) => state.bootstrap);
  const rightPanel = useIdeStore((state) => state.rightPanel);
  const setRightPanel = useIdeStore((state) => state.setRightPanel);
  const uiMode = useIdeStore((state) => state.uiMode);
  const stages = useIdeStore((state) => state.stages);
  const taskInput = useIdeStore((state) => state.taskInput);
  const setTaskInput = useIdeStore((state) => state.setTaskInput);
  const runAction = useIdeStore((state) => state.runAction);
  const modelStatus = useIdeStore((state) => state.modelStatus);
  const currentResult = useIdeStore((state) => state.currentResult);
  const currentTask = useIdeStore((state) => state.currentTask);
  const activePath = useIdeStore((state) => state.activePath);
  const refreshWorkspace = useIdeStore((state) => state.refreshWorkspace);
  const refreshMemory = useIdeStore((state) => state.refreshMemory);
  const refreshSystem = useIdeStore((state) => state.refreshSystem);
  const saveActiveFile = useIdeStore((state) => state.saveActiveFile);
  const reloadActiveFile = useIdeStore((state) => state.reloadActiveFile);
  const openSpecsWindow = useIdeStore((state) => state.openSpecsWindow);
  const systemSnapshot = useIdeStore((state) => state.systemSnapshot);
  const systemLoading = useIdeStore((state) => state.systemLoading);
  const runtimeFlags = useIdeStore((state) => state.runtimeFlags);
  const updateRuntimeFlag = useIdeStore((state) => state.updateRuntimeFlag);
  const memoryEntries = useIdeStore((state) => state.memoryEntries);
  const memoryDraftTitle = useIdeStore((state) => state.memoryDraftTitle);
  const setMemoryDraftTitle = useIdeStore((state) => state.setMemoryDraftTitle);
  const memoryDraftContent = useIdeStore((state) => state.memoryDraftContent);
  const setMemoryDraftContent = useIdeStore((state) => state.setMemoryDraftContent);
  const saveMemory = useIdeStore((state) => state.saveMemory);
  const workspaceSnapshot = useIdeStore((state) => state.workspaceSnapshot);
  const runningCommands = useIdeStore((state) => state.runningCommands);
  const liveScoreboard = useIdeStore((state) => state.scoreboard);

  const stageSummary = useMemo(
    () => stages.find((stage) => stage.stage === "final")?.summary || currentResult?.finalSummary || "",
    [currentResult?.finalSummary, stages]
  );
  const scoreboard = liveScoreboard || bootstrap?.scoreboard || null;
  const leaderboardEntries = useMemo(
    () => (Array.isArray(scoreboard?.entries) ? scoreboard.entries.slice(0, 6) : []),
    [scoreboard]
  );
  const brains = uiMode === "chat" ? bootstrap?.chatBrains || [] : bootstrap?.ideBrains || bootstrap?.brains || [];

  return (
    <Surface className="h-full">
      <SurfaceHeader
        title="Helix IDE"
        subtitle={currentTask?.task || activePath || "AI-first coding workspace"}
        actions={<StatusBadge tone={toneForModelStatus(modelStatus)}>{modelStatus}</StatusBadge>}
      />

      <div className="grid gap-2 border-b border-white/6 px-4 py-4">
        {rightTabs.map((tab) => (
          <SidebarTabButton
            key={tab.id}
            label={tab.label}
            icon={tab.icon}
            active={rightPanel === tab.id}
            onClick={() => setRightPanel(tab.id)}
          />
        ))}
      </div>

      <div className="ide-scroll flex-1 overflow-y-auto px-3 py-3">
        {rightPanel === "helix" ? (
          uiMode === "chat" ? (
            <div className="space-y-4">
              <BrainStageTimeline brains={brains} stages={[]} modelStatus={modelStatus} />

              <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
                <div className="flex items-center justify-between gap-3">
                  <SectionTitle>Chat Arena</SectionTitle>
                  <StatusBadge tone="accent">
                    {scoreboard?.highScore ?? 0} high score
                  </StatusBadge>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  Two contenders answer independently in chat. Byst judges the stronger answer,
                  updates the permanent scoreboard, and tries to keep everyone chasing the top score.
                </p>

                {scoreboard?.leader ? (
                  <div className="mt-4 rounded-2xl border border-red-400/20 bg-red-500/10 px-3 py-3">
                    <p className="text-xs uppercase tracking-[0.24em] text-red-200/75">Leader</p>
                    <p className="mt-2 text-sm font-medium text-white">
                      {scoreboard.leader.label} is leading with {scoreboard.leader.score}
                    </p>
                  </div>
                ) : null}

                <div className="mt-4 space-y-2">
                  {leaderboardEntries.length ? (
                    leaderboardEntries.map((entry, index) => (
                      <div
                        key={entry.id}
                        className="rounded-2xl border border-white/8 bg-white/4 px-3 py-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-white">
                              {index + 1}. {entry.label}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {entry.role} | {entry.model}
                            </p>
                          </div>
                          <StatusBadge tone={index === 0 ? "success" : "neutral"}>
                            {entry.score}
                          </StatusBadge>
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                          {entry.wins} wins | {entry.losses} losses | {entry.judgements} judgements
                        </p>
                      </div>
                    ))
                  ) : (
                    <EmptyState
                      icon={Rocket}
                      title="Scoreboard is ready"
                      description="The first judged chat round will set the opening high score."
                      className="mt-3 min-h-[180px]"
                    />
                  )}
                </div>
              </div>

              <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
                <SectionTitle>Mode Split</SectionTitle>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  Chat mode runs contender versus contender with Byst as judge. IDE actions keep the
                  planner, builder, and critic roles for edits, refactors, and debugging.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <BrainStageTimeline brains={brains} stages={stages} modelStatus={modelStatus} />

              <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
                <SectionTitle>Task</SectionTitle>
                <textarea
                  value={taskInput}
                  onChange={(event) => setTaskInput(event.target.value)}
                  placeholder="Describe the change, feature, bug, or writing task."
                  className="mt-3 min-h-[120px] w-full rounded-[22px] border border-white/8 bg-white/5 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-red-400/35 focus:bg-white/7"
                />

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {actionButtons.map((action) => {
                    const Icon = action.icon;
                    return (
                      <ActionButton
                        key={action.id}
                        onClick={() => runAction(action.id)}
                        busy={modelStatus === "running" && currentTask?.action === action.id}
                        disabled={modelStatus === "running"}
                        variant={action.id === "build" || action.id === "fix" ? "primary" : "default"}
                        className="justify-start"
                      >
                        <Icon className="h-4 w-4" />
                        {action.label}
                      </ActionButton>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
                <div className="flex items-center justify-between gap-3">
                  <SectionTitle>Final</SectionTitle>
                  {currentResult?.filesChanged?.length ? (
                    <StatusBadge tone="success">{currentResult.filesChanged.length} files</StatusBadge>
                  ) : null}
                </div>

                {stageSummary ? (
                  <div className="markdown-shell mt-3 text-sm leading-7 text-slate-200">
                    <Suspense fallback={<p className="text-sm text-slate-300">{stageSummary}</p>}>
                      <MarkdownContent>{stageSummary}</MarkdownContent>
                    </Suspense>
                  </div>
                ) : (
                  <EmptyState
                    icon={Rocket}
                    title="Planner -> Builder -> Critic"
                    description="Helix shows stage summaries only, then applies accepted changes back into the workspace."
                    className="mt-3 min-h-[180px]"
                  />
                )}
              </div>
            </div>
          )
        ) : null}

        {rightPanel === "tools" ? (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <ActionButton onClick={() => saveActiveFile()} variant="primary">
                <Save className="h-4 w-4" />
                Save file
              </ActionButton>
              <ActionButton onClick={() => reloadActiveFile()}>
                <RefreshCw className="h-4 w-4" />
                Reload file
              </ActionButton>
              <ActionButton onClick={() => refreshWorkspace()}>
                <RefreshCw className="h-4 w-4" />
                Refresh tree
              </ActionButton>
              <ActionButton onClick={() => refreshMemory()}>
                <MemoryStick className="h-4 w-4" />
                Refresh memory
              </ActionButton>
              <ActionButton onClick={() => refreshSystem()}>
                <ShieldCheck className="h-4 w-4" />
                Refresh system
              </ActionButton>
              <ActionButton onClick={() => openSpecsWindow()}>
                <ScanSearch className="h-4 w-4" />
                Open specs
              </ActionButton>
            </div>

            <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
              <SectionTitle>Context</SectionTitle>
              <div className="mt-3 grid gap-3">
                <div className="rounded-2xl border border-white/8 bg-white/4 px-3 py-3">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Current file</p>
                  <p className="mt-2 truncate text-sm text-white">{activePath || "No file selected"}</p>
                </div>
                <div className="rounded-2xl border border-white/8 bg-white/4 px-3 py-3">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Workspace</p>
                  <p className="mt-2 text-sm text-white">{workspaceSnapshot?.rootName || "Loading"}</p>
                  <p className="mt-1 text-xs text-slate-400">{workspaceSnapshot?.totalFiles || 0} files indexed</p>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {rightPanel === "status" ? (
          <div className="space-y-4">
            <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
              <SectionTitle>Runtime</SectionTitle>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={`rounded-2xl border px-3 py-2 text-sm transition ${
                    runtimeFlags.online
                      ? "border-red-400/35 bg-red-500/10 text-red-50"
                      : "border-white/8 bg-white/4 text-slate-300"
                  }`}
                  onClick={() => updateRuntimeFlag("online", !runtimeFlags.online)}
                >
                  {runtimeFlags.online ? "Online" : "Offline"}
                </button>
                <button
                  type="button"
                  className={`rounded-2xl border px-3 py-2 text-sm transition ${
                    runtimeFlags.execute
                      ? "border-red-400/35 bg-red-500/10 text-red-50"
                      : "border-white/8 bg-white/4 text-slate-300"
                  }`}
                  onClick={() => updateRuntimeFlag("execute", !runtimeFlags.execute)}
                >
                  {runtimeFlags.execute ? "Execute" : "Plan"}
                </button>
                <button
                  type="button"
                  className={`rounded-2xl border px-3 py-2 text-sm transition ${
                    runtimeFlags.mode === "local"
                      ? "border-red-400/35 bg-red-500/10 text-red-50"
                      : "border-white/8 bg-white/4 text-slate-300"
                  }`}
                  onClick={() => updateRuntimeFlag("mode", "local")}
                >
                  Local
                </button>
                <button
                  type="button"
                  className={`rounded-2xl border px-3 py-2 text-sm transition ${
                    runtimeFlags.mode === "vps"
                      ? "border-red-400/35 bg-red-500/10 text-red-50"
                      : "border-white/8 bg-white/4 text-slate-300"
                  }`}
                  onClick={() => updateRuntimeFlag("mode", "vps")}
                >
                  VPS
                </button>
              </div>

              <input
                value={runtimeFlags.remoteHost}
                onChange={(event) => updateRuntimeFlag("remoteHost", event.target.value)}
                placeholder="Remote host"
                className="mt-4 h-11 w-full rounded-2xl border border-white/8 bg-white/5 px-4 text-sm text-slate-100 outline-none transition focus:border-red-400/35 focus:bg-white/7"
              />
            </div>

            <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
              <div className="flex items-center justify-between gap-3">
                <SectionTitle>System</SectionTitle>
                <StatusBadge tone={systemLoading ? "warning" : "neutral"}>
                  {systemLoading ? "refreshing" : systemSnapshot?.at || "idle"}
                </StatusBadge>
              </div>
              <div className="mt-4 grid gap-3">
                <StatMeter
                  label="CPU"
                  value={systemSnapshot?.cpuUsage || "--"}
                  percent={Number.parseFloat(String(systemSnapshot?.cpuUsage || 0))}
                />
                <StatMeter
                  label="Memory"
                  value={
                    systemSnapshot?.memoryUsed && systemSnapshot?.memoryTotal
                      ? `${systemSnapshot.memoryUsed} / ${systemSnapshot.memoryTotal}`
                      : "--"
                  }
                  percent={Number.parseFloat(String(systemSnapshot?.memoryPercent || 0))}
                  tone="amber"
                />
                <StatMeter
                  label="Commands"
                  value={`${runningCommands.length} active`}
                  percent={runningCommands.length > 0 ? 100 : 0}
                  tone="emerald"
                />
              </div>
            </div>
          </div>
        ) : null}

        {rightPanel === "memory" ? (
          <div className="space-y-4">
            <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
              <SectionTitle>Store note</SectionTitle>
              <input
                value={memoryDraftTitle}
                onChange={(event) => setMemoryDraftTitle(event.target.value)}
                placeholder="Title"
                className="mt-3 h-11 w-full rounded-2xl border border-white/8 bg-white/5 px-4 text-sm text-slate-100 outline-none transition focus:border-red-400/35 focus:bg-white/7"
              />
              <textarea
                value={memoryDraftContent}
                onChange={(event) => setMemoryDraftContent(event.target.value)}
                placeholder="Project rule, preference, or recurring fix."
                className="mt-3 min-h-[120px] w-full rounded-[22px] border border-white/8 bg-white/5 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-red-400/35 focus:bg-white/7"
              />
              <ActionButton onClick={() => saveMemory()} variant="primary" className="mt-3 w-full">
                <MemoryStick className="h-4 w-4" />
                Save to memory
              </ActionButton>
            </div>

            <div className="space-y-2">
              {memoryEntries.length ? (
                memoryEntries.map((entry) => (
                  <div key={entry.id || `${entry.title}-${entry.createdAt}`} className="rounded-2xl border border-white/8 bg-black/20 px-3 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium text-white">{entry.title}</p>
                      <StatusBadge tone="neutral">{entry.kind}</StatusBadge>
                    </div>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-300">{entry.content}</p>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={MemoryStick}
                  title="Memory is empty"
                  description="Save stable project rules and Helix will reuse them in future task planning."
                />
              )}
            </div>
          </div>
        ) : null}
      </div>
    </Surface>
  );
}
