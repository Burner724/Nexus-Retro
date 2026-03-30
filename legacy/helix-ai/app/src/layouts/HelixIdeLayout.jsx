import { startTransition, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Code2, Play, Save, Square, WandSparkles } from "lucide-react";
import { Group, Panel, Separator } from "react-resizable-panels";
import EditorTabs from "@/editor/EditorTabs.jsx";
import MonacoEditorPane from "@/editor/MonacoEditorPane.jsx";
import LeftSidebar from "@/panels/LeftSidebar.jsx";
import RightSidebar from "@/panels/RightSidebar.jsx";
import BottomDock from "@/panels/BottomDock.jsx";
import HelixChatPanel from "@/panels/HelixChatPanel.jsx";
import { ActionButton, EmptyState, StatusBadge } from "@/components/ide/chrome.jsx";
import { useIdeStore } from "@/services/ide-store.js";

const modeButtons = [
  { id: "chat", label: "Chat" },
  { id: "code", label: "Code" },
  { id: "build", label: "Build" },
  { id: "fix", label: "Fix" }
];

function resizeHandleClasses(direction) {
  return direction === "horizontal"
    ? "group relative h-2 bg-transparent after:absolute after:left-0 after:top-1/2 after:h-px after:w-full after:-translate-y-1/2 after:bg-white/7 after:transition hover:after:bg-red-400/45"
    : "group relative w-2 bg-transparent after:absolute after:left-1/2 after:top-0 after:h-full after:w-px after:-translate-x-1/2 after:bg-white/7 after:transition hover:after:bg-red-400/45";
}

function BootState() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="panel-shell mx-auto flex min-h-[320px] w-full max-w-[560px] flex-col items-center justify-center gap-4 rounded-[30px] px-8 py-10 text-center"
    >
      <div className="rounded-[24px] border border-red-400/20 bg-red-500/10 p-4 text-red-100">
        <WandSparkles className="h-8 w-8" />
      </div>
      <div>
        <p className="text-xs uppercase tracking-[0.32em] text-red-200/70">Helix AI</p>
        <h1 className="mt-3 text-3xl font-semibold text-white">Opening workspace</h1>
        <p className="mt-2 text-sm text-slate-400">Loading the IDE shell, project tree, and active context.</p>
      </div>
    </motion.div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="mx-auto flex w-full max-w-[620px] flex-col items-center justify-center py-16">
      <EmptyState
        icon={Code2}
        title="Helix could not boot"
        description={message}
        action={
          <ActionButton onClick={onRetry} variant="primary">
            Retry
          </ActionButton>
        }
      />
    </div>
  );
}

export default function HelixIdeLayout() {
  const initialize = useIdeStore((state) => state.initialize);
  const initializing = useIdeStore((state) => state.initializing);
  const bootError = useIdeStore((state) => state.bootError);
  const bootstrap = useIdeStore((state) => state.bootstrap);
  const openTabs = useIdeStore((state) => state.openTabs);
  const activePath = useIdeStore((state) => state.activePath);
  const activateTab = useIdeStore((state) => state.activateTab);
  const closeTab = useIdeStore((state) => state.closeTab);
  const saveActiveFile = useIdeStore((state) => state.saveActiveFile);
  const saveFile = useIdeStore((state) => state.saveFile);
  const updateActiveContent = useIdeStore((state) => state.updateActiveContent);
  const uiMode = useIdeStore((state) => state.uiMode);
  const setUiMode = useIdeStore((state) => state.setUiMode);
  const commandInput = useIdeStore((state) => state.commandInput);
  const runCommand = useIdeStore((state) => state.runCommand);
  const stopLatestCommand = useIdeStore((state) => state.stopLatestCommand);
  const runningCommands = useIdeStore((state) => state.runningCommands);
  const modelStatus = useIdeStore((state) => state.modelStatus);

  const activeFile = useMemo(
    () => openTabs.find((tab) => tab.path === activePath) || null,
    [activePath, openTabs]
  );

  useEffect(() => {
    startTransition(() => {
      void initialize();
    });
  }, [initialize]);

  return (
    <main className="dashboard-root">
      <div className="hero-mesh" />
      <div className="scanline" />
      <div className="grid-haze" />

      <div className="relative z-10 min-h-screen p-3">
        <AnimatePresence mode="wait">
          {initializing && !bootstrap ? (
            <motion.div
              key="boot"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex min-h-[calc(100vh-24px)] items-center justify-center"
            >
              <BootState />
            </motion.div>
          ) : (
            <motion.div
              key="ide"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="flex min-h-[calc(100vh-24px)] flex-col gap-3"
            >
              {bootError && !bootstrap ? (
                <ErrorState onRetry={() => void initialize()} message={bootError} />
              ) : (
                <>
                  <header className="panel-shell flex items-center justify-between gap-4 rounded-[24px] px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-[0.32em] text-red-200/70">Helix AI</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <h1 className="truncate text-2xl font-semibold text-white">
                          {bootstrap?.projectName || "Helix AI"}
                        </h1>
                        {uiMode === "chat" ? <StatusBadge tone="accent">conversation</StatusBadge> : null}
                        {activeFile ? <StatusBadge tone="neutral">{activeFile.path}</StatusBadge> : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <div className="flex items-center gap-2 rounded-[20px] border border-white/8 bg-black/20 p-1">
                        {modeButtons.map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            className={`rounded-2xl px-3 py-2 text-sm transition ${
                              uiMode === mode.id
                                ? "bg-red-500/12 text-red-50"
                                : "text-slate-300 hover:bg-white/7 hover:text-white"
                            }`}
                            onClick={() => setUiMode(mode.id)}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>

                      <ActionButton onClick={() => saveActiveFile()} variant="default">
                        <Save className="h-4 w-4" />
                        Save
                      </ActionButton>
                      <ActionButton onClick={() => runCommand(commandInput)} variant="primary">
                        <Play className="h-4 w-4" />
                        Run
                      </ActionButton>
                      <ActionButton onClick={() => stopLatestCommand()} disabled={!runningCommands.length}>
                        <Square className="h-4 w-4" />
                        Stop
                      </ActionButton>
                      <StatusBadge tone={modelStatus === "error" ? "danger" : modelStatus === "running" ? "accent" : "neutral"}>
                        {modelStatus}
                      </StatusBadge>
                    </div>
                  </header>

                  <Group orientation="horizontal" className="min-h-0 flex-1">
                    <Panel defaultSize={18} minSize={14}>
                      <LeftSidebar />
                    </Panel>

                    <Separator className={resizeHandleClasses("vertical")} />

                    <Panel defaultSize={56} minSize={34}>
                      <Group orientation="vertical" className="h-full min-h-0">
                        <Panel defaultSize={72} minSize={42}>
                          {uiMode === "chat" ? (
                            <HelixChatPanel />
                          ) : (
                            <section className="panel-shell flex h-full min-h-0 flex-col overflow-hidden rounded-[24px]">
                              <EditorTabs
                                tabs={openTabs}
                                activePath={activePath}
                                onSelect={activateTab}
                                onClose={closeTab}
                                onSave={saveFile}
                              />
                              <MonacoEditorPane file={activeFile} onChange={updateActiveContent} />
                            </section>
                          )}
                        </Panel>

                        <Separator className={resizeHandleClasses("horizontal")} />

                        <Panel defaultSize={28} minSize={18}>
                          <BottomDock />
                        </Panel>
                      </Group>
                    </Panel>

                    <Separator className={resizeHandleClasses("vertical")} />

                    <Panel defaultSize={26} minSize={18}>
                      <RightSidebar />
                    </Panel>
                  </Group>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
