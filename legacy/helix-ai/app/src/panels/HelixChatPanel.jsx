import { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import { Bot, MessageSquareText, SendHorizontal, Sparkles, TriangleAlert } from "lucide-react";
import {
  ActionButton,
  EmptyState,
  SectionTitle,
  StatusBadge,
  Surface,
  SurfaceHeader
} from "@/components/ide/chrome.jsx";
import { cn } from "@/lib/utils.js";
import { useIdeStore } from "@/services/ide-store.js";

const MarkdownContent = lazy(() => import("@/components/renderers/MarkdownContent.jsx"));

function ChatBubble({ entry }) {
  const isAssistant = entry.role === "assistant";

  return (
    <div className={cn("flex", isAssistant ? "justify-start" : "justify-end")}>
      <div
        className={cn(
          "max-w-[86%] rounded-[24px] border px-4 py-3 shadow-[0_20px_40px_rgba(0,0,0,0.18)]",
          isAssistant
            ? "border-white/8 bg-white/5 text-slate-100"
            : "border-red-400/25 bg-red-500/10 text-red-50"
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] uppercase tracking-[0.24em] text-slate-400">
            {isAssistant ? "Helix" : "You"}
          </p>
          <StatusBadge tone={isAssistant ? "accent" : "neutral"} className="px-2.5 py-0.5">
            {new Date(entry.timestamp).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit"
            })}
          </StatusBadge>
        </div>

        {isAssistant ? (
          <div className="markdown-shell mt-3 text-sm leading-7 text-slate-100">
            <Suspense fallback={<p className="whitespace-pre-wrap text-sm">{entry.content}</p>}>
              <MarkdownContent>{entry.content}</MarkdownContent>
            </Suspense>
          </div>
        ) : (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{entry.content}</p>
        )}

        {entry.meta ? <p className="mt-3 text-xs text-slate-400">{entry.meta}</p> : null}
      </div>
    </div>
  );
}

export default function HelixChatPanel() {
  const bootstrap = useIdeStore((state) => state.bootstrap);
  const activePath = useIdeStore((state) => state.activePath);
  const uiMode = useIdeStore((state) => state.uiMode);
  const chatBusy = useIdeStore((state) => state.chatBusy);
  const chatInput = useIdeStore((state) => state.chatInput);
  const setChatInput = useIdeStore((state) => state.setChatInput);
  const chatMessages = useIdeStore((state) => state.chatMessages);
  const problems = useIdeStore((state) => state.problems);
  const sendChatMessage = useIdeStore((state) => state.sendChatMessage);

  const scrollAnchorRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chatBusy, chatMessages.length]);

  useEffect(() => {
    if (uiMode !== "chat" || chatBusy) {
      return undefined;
    }

    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => window.cancelAnimationFrame(frame);
  }, [chatBusy, uiMode]);

  const chatSubtitle = useMemo(() => {
    const chatBrains = Array.isArray(bootstrap?.chatBrains) ? bootstrap.chatBrains : [];
    const contenders = chatBrains
      .filter((brain) => brain.role === "contender")
      .map((brain) => brain.label)
      .slice(0, 2);
    const judge = chatBrains.find((brain) => brain.role === "judge");

    if (contenders.length === 2 && judge) {
      return `${contenders[0]} and ${contenders[1]} answer here. ${judge.label} judges the winner.`;
    }

    return activePath
      ? `${activePath} stays in view while you chat.`
      : "Talk with Helix here. The terminal stays for commands.";
  }, [activePath, bootstrap?.chatBrains]);

  const quickPrompts = useMemo(
    () =>
      [
        activePath
          ? {
              label: "Explain current file",
              prompt: `Explain ${activePath} and tell me what matters most.`
            }
          : null,
        problems[0]
          ? {
              label: "Help with latest error",
              prompt: `Help me understand this issue and how to fix it: ${problems[0].message}`
            }
          : null,
        {
          label: "Plan next steps",
          prompt: `What should I work on next in ${bootstrap?.projectName || "this project"}?`
        }
      ].filter(Boolean),
    [activePath, bootstrap?.projectName, problems]
  );

  return (
    <Surface className="h-full">
      <SurfaceHeader
        title="Chat"
        subtitle={chatSubtitle}
        icon={MessageSquareText}
        actions={
          <StatusBadge tone={chatBusy ? "accent" : "neutral"} pulse={chatBusy}>
            {chatBusy ? "thinking" : "ready"}
          </StatusBadge>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col px-3 py-3">
        <div className="mb-3 rounded-[22px] border border-white/8 bg-black/20 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <SectionTitle>Quick prompts</SectionTitle>
            <p className="text-xs text-slate-500">Chat uses contenders and a judge. IDE edits keep role-based brains.</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt.label}
                type="button"
                className="rounded-full border border-white/8 bg-white/5 px-3 py-2 text-sm text-slate-200 transition hover:border-red-400/35 hover:bg-red-500/10 hover:text-white"
                onClick={() => void sendChatMessage(prompt.prompt)}
                disabled={chatBusy}
              >
                {prompt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ide-scroll min-h-0 flex-1 overflow-y-auto pr-1">
          {chatMessages.length ? (
            <div className="space-y-3">
              {chatMessages.map((entry) => (
                <ChatBubble key={entry.id} entry={entry} />
              ))}
              <div ref={scrollAnchorRef} />
            </div>
          ) : (
            <EmptyState
              icon={Bot}
              title="Start a Helix conversation"
              description="Ask for explanations, planning help, debugging guidance, or writing support here."
            />
          )}
        </div>

        <div className="mt-3 rounded-[22px] border border-white/8 bg-black/20 p-3">
          <textarea
            ref={inputRef}
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void sendChatMessage();
              }
            }}
            placeholder="Ask Helix about code, files, bugs, or next steps."
            className="min-h-[116px] w-full resize-none rounded-[20px] border border-white/8 bg-white/5 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-red-400/35 focus:bg-white/7"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              {problems.length ? <TriangleAlert className="h-4 w-4 text-red-200" /> : <Sparkles className="h-4 w-4 text-red-200" />}
              <span>
                {problems.length
                  ? `${problems.length} active issue${problems.length === 1 ? "" : "s"} available for context.`
                  : "Chat keeps contender judging separate from command execution."}
              </span>
            </div>

            <ActionButton onClick={() => sendChatMessage()} busy={chatBusy} variant="primary">
              <SendHorizontal className="h-4 w-4" />
              Send
            </ActionButton>
          </div>
        </div>
      </div>
    </Surface>
  );
}
