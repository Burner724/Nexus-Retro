import { AlertTriangle, Clock3, FileWarning, Logs, TerminalSquare } from "lucide-react";
import { ActionButton, EmptyState, SidebarTabButton, StatusBadge, Surface, SurfaceHeader } from "@/components/ide/chrome.jsx";
import XTermConsole from "@/tools/XTermConsole.jsx";
import { useIdeStore } from "@/services/ide-store.js";

const dockTabs = [
  { id: "terminal", label: "Terminal", icon: TerminalSquare },
  { id: "logs", label: "Logs", icon: Logs },
  { id: "problems", label: "Problems", icon: AlertTriangle }
];

function formatTimestamp(value) {
  if (!value) {
    return "--";
  }

  return new Date(value).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

export default function BottomDock() {
  const bottomPanel = useIdeStore((state) => state.bottomPanel);
  const setBottomPanel = useIdeStore((state) => state.setBottomPanel);
  const terminalEvents = useIdeStore((state) => state.terminalEvents);
  const logs = useIdeStore((state) => state.logs);
  const problems = useIdeStore((state) => state.problems);
  const commandInput = useIdeStore((state) => state.commandInput);
  const setCommandInput = useIdeStore((state) => state.setCommandInput);
  const runCommand = useIdeStore((state) => state.runCommand);
  const stopLatestCommand = useIdeStore((state) => state.stopLatestCommand);
  const runningCommands = useIdeStore((state) => state.runningCommands);

  return (
    <Surface className="h-full">
      <SurfaceHeader
        title="Terminal + Diagnostics"
        subtitle={runningCommands.length ? `${runningCommands.length} command running` : "Commands only"}
        actions={
          <div className="flex items-center gap-2">
            {dockTabs.map((tab) => (
              <SidebarTabButton
                key={tab.id}
                label={tab.label}
                icon={tab.icon}
                active={bottomPanel === tab.id}
                onClick={() => setBottomPanel(tab.id)}
              />
            ))}
          </div>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col px-3 py-3">
        {bottomPanel === "terminal" ? (
          <>
            <div className="min-h-0 flex-1 overflow-hidden rounded-[22px] border border-white/8 bg-black/20 p-2">
              <XTermConsole events={terminalEvents} />
            </div>
            <div className="mt-3 flex items-center gap-3">
              <input
                value={commandInput}
                onChange={(event) => setCommandInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void runCommand(commandInput);
                  }
                }}
                placeholder="Run a workspace command here"
                className="h-11 flex-1 rounded-2xl border border-white/8 bg-white/5 px-4 text-sm text-slate-100 outline-none transition focus:border-red-400/35 focus:bg-white/7"
              />
              <p className="text-xs text-slate-500">Use Chat mode for conversation.</p>
              <ActionButton onClick={() => runCommand(commandInput)} variant="primary">
                Run
              </ActionButton>
              <ActionButton onClick={() => stopLatestCommand()} disabled={!runningCommands.length}>
                Stop
              </ActionButton>
            </div>
          </>
        ) : null}

        {bottomPanel === "logs" ? (
          <div className="ide-scroll min-h-0 flex-1 overflow-y-auto pr-1">
            {logs.length ? (
              <div className="space-y-2">
                {[...logs].reverse().map((entry) => (
                  <div key={entry.id} className="rounded-2xl border border-white/8 bg-black/20 px-3 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Clock3 className="h-4 w-4 text-slate-500" />
                        <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{entry.level}</p>
                      </div>
                      <StatusBadge tone={entry.level === "error" ? "danger" : "neutral"}>
                        {formatTimestamp(entry.timestamp)}
                      </StatusBadge>
                    </div>
                    <p className="mt-2 text-sm text-slate-200">{entry.message}</p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Logs}
                title="No logs yet"
                description="Planner, Builder, Critic, and terminal activity will show up here."
              />
            )}
          </div>
        ) : null}

        {bottomPanel === "problems" ? (
          <div className="ide-scroll min-h-0 flex-1 overflow-y-auto pr-1">
            {problems.length ? (
              <div className="space-y-2">
                {problems.map((problem) => (
                  <div key={problem.id} className="rounded-2xl border border-red-500/20 bg-red-500/8 px-3 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs uppercase tracking-[0.24em] text-red-100">{problem.source}</p>
                      <StatusBadge tone={problem.severity === "warning" ? "warning" : "danger"}>
                        {problem.severity}
                      </StatusBadge>
                    </div>
                    <p className="mt-2 text-sm text-red-50">{problem.message}</p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FileWarning}
                title="No active problems"
                description="Critic findings, runtime failures, and terminal issues will surface here."
              />
            )}
          </div>
        ) : null}
      </div>
    </Surface>
  );
}
