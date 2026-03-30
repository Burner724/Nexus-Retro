import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Clock3,
  Files,
  FolderClosed,
  FolderOpen,
  MessageSquareText,
  Search,
  Sparkles
} from "lucide-react";
import { EmptyState, SectionTitle, SidebarTabButton, StatusBadge, Surface, SurfaceHeader } from "@/components/ide/chrome.jsx";
import { useIdeStore } from "@/services/ide-store.js";
import { cn } from "@/lib/utils.js";

const leftTabs = [
  { id: "files", label: "Files", icon: Files },
  { id: "open", label: "Open", icon: FolderOpen },
  { id: "memory", label: "Memory", icon: Sparkles },
  { id: "chats", label: "Chats", icon: MessageSquareText }
];

function formatTimestamp(value) {
  if (!value) {
    return "--";
  }

  return new Date(value).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function TreeNode({ node, activePath, onOpen, expandedPaths, togglePath, depth = 0 }) {
  const isDirectory = node.type === "directory";
  const isExpanded = expandedPaths.has(node.path) || activePath.startsWith(`${node.path}/`);

  if (isDirectory) {
    return (
      <div className="space-y-1">
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm text-slate-300 transition hover:bg-white/6 hover:text-white"
          style={{ paddingLeft: `${10 + depth * 12}px` }}
          onClick={() => togglePath(node.path)}
        >
          {isExpanded ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
          {isExpanded ? <FolderOpen className="h-4 w-4 shrink-0 text-red-200" /> : <FolderClosed className="h-4 w-4 shrink-0 text-slate-400" />}
          <span className="truncate">{node.name}</span>
        </button>

        {isExpanded ? (
          <div className="space-y-1">
            {(node.children || []).map((child) => (
              <TreeNode
                key={child.path}
                node={child}
                activePath={activePath}
                onOpen={onOpen}
                expandedPaths={expandedPaths}
                togglePath={togglePath}
                depth={depth + 1}
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={cn(
        "flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm transition",
        activePath === node.path
          ? "bg-red-500/10 text-red-50"
          : "text-slate-300 hover:bg-white/6 hover:text-white"
      )}
      style={{ paddingLeft: `${28 + depth * 12}px` }}
      onClick={() => onOpen(node.path)}
    >
      <span className="truncate">{node.name}</span>
    </button>
  );
}

export default function LeftSidebar() {
  const bootstrap = useIdeStore((state) => state.bootstrap);
  const leftPanel = useIdeStore((state) => state.leftPanel);
  const setLeftPanel = useIdeStore((state) => state.setLeftPanel);
  const workspaceTree = useIdeStore((state) => state.workspaceTree);
  const workspaceSnapshot = useIdeStore((state) => state.workspaceSnapshot);
  const openTabs = useIdeStore((state) => state.openTabs);
  const activePath = useIdeStore((state) => state.activePath);
  const openFile = useIdeStore((state) => state.openFile);
  const searchQuery = useIdeStore((state) => state.searchQuery);
  const setSearchQuery = useIdeStore((state) => state.setSearchQuery);
  const searchWorkspace = useIdeStore((state) => state.searchWorkspace);
  const searchResults = useIdeStore((state) => state.searchResults);
  const searchLoading = useIdeStore((state) => state.searchLoading);
  const memoryEntries = useIdeStore((state) => state.memoryEntries);
  const chatMessages = useIdeStore((state) => state.chatMessages);

  const deferredSearch = useDeferredValue(searchQuery);
  const [expandedPaths, setExpandedPaths] = useState(() => new Set());

  const tabBadges = useMemo(
    () => ({
      files: String(workspaceSnapshot?.totalFiles || workspaceTree.length || 0),
      open: String(openTabs.length || 0),
      memory: String(memoryEntries.length || 0),
      chats: String(chatMessages.filter((entry) => entry.role === "user").length || 0)
    }),
    [chatMessages, memoryEntries.length, openTabs.length, workspaceSnapshot?.totalFiles, workspaceTree.length]
  );

  useEffect(() => {
    if (!workspaceTree.length) {
      return;
    }

    setExpandedPaths((current) => {
      if (current.size > 0) {
        return current;
      }

      return new Set(workspaceTree.filter((node) => node.type === "directory").slice(0, 4).map((node) => node.path));
    });
  }, [workspaceTree]);

  useEffect(() => {
    const query = String(deferredSearch || "").trim();
    if (!query) {
      useIdeStore.setState({ searchResults: [] });
      return;
    }

    const timer = window.setTimeout(() => {
      void searchWorkspace(query);
    }, 180);

    return () => window.clearTimeout(timer);
  }, [deferredSearch, searchWorkspace]);

  return (
    <Surface className="h-full">
      <SurfaceHeader
        title="Project"
        subtitle={bootstrap?.projectName || "Helix AI"}
        actions={<StatusBadge tone="accent">{workspaceSnapshot?.rootName || "workspace"}</StatusBadge>}
      />

      <div className="grid gap-3 border-b border-white/6 px-4 py-4">
        <div className="rounded-[22px] border border-white/8 bg-black/20 p-4">
          <SectionTitle>Workspace</SectionTitle>
          <p className="mt-2 truncate text-sm font-medium text-white">{workspaceSnapshot?.rootPath || "Loading"}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatusBadge tone="neutral">{workspaceSnapshot?.totalFiles || 0} files</StatusBadge>
            <StatusBadge tone="neutral">{openTabs.length} open</StatusBadge>
          </div>
        </div>

        <div className="grid gap-2">
          {leftTabs.map((tab) => (
            <SidebarTabButton
              key={tab.id}
              label={tab.label}
              icon={tab.icon}
              badge={tabBadges[tab.id]}
              active={leftPanel === tab.id}
              onClick={() => setLeftPanel(tab.id)}
            />
          ))}
        </div>
      </div>

      <div className="ide-scroll flex-1 overflow-y-auto px-3 py-3">
        {leftPanel === "files" ? (
          <div className="space-y-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search files or symbols"
                className="h-11 w-full rounded-2xl border border-white/8 bg-white/5 pl-10 pr-4 text-sm text-slate-100 outline-none transition focus:border-red-400/35 focus:bg-white/7"
              />
            </label>

            {searchQuery.trim() ? (
              <div className="space-y-2">
                <SectionTitle>{searchLoading ? "Searching" : "Results"}</SectionTitle>
                {searchResults.length ? (
                  searchResults.map((result) => (
                    <button
                      key={`${result.path}-${result.line || 0}-${result.excerpt || ""}`}
                      type="button"
                      className="w-full rounded-2xl border border-white/8 bg-black/20 px-3 py-3 text-left transition hover:border-white/14 hover:bg-white/6"
                      onClick={() => openFile(result.path)}
                    >
                      <p className="truncate text-sm font-medium text-white">{result.path}</p>
                      {result.excerpt ? <p className="mt-1 line-clamp-2 text-xs text-slate-400">{result.excerpt}</p> : null}
                    </button>
                  ))
                ) : (
                  <EmptyState
                    icon={Search}
                    title="No matches yet"
                    description="Try a filename, folder name, function, or component."
                  />
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {workspaceTree.map((node) => (
                  <TreeNode
                    key={node.path}
                    node={node}
                    activePath={activePath}
                    onOpen={openFile}
                    expandedPaths={expandedPaths}
                    togglePath={(path) =>
                      setExpandedPaths((current) => {
                        const next = new Set(current);
                        if (next.has(path)) {
                          next.delete(path);
                        } else {
                          next.add(path);
                        }
                        return next;
                      })
                    }
                  />
                ))}
              </div>
            )}
          </div>
        ) : null}

        {leftPanel === "open" ? (
          <div className="space-y-2">
            {openTabs.length ? (
              openTabs.map((tab) => (
                <button
                  key={tab.path}
                  type="button"
                  className={cn(
                    "w-full rounded-2xl border px-3 py-3 text-left transition",
                    activePath === tab.path
                      ? "border-red-400/35 bg-red-500/10 text-red-50"
                      : "border-white/8 bg-black/20 text-slate-300 hover:border-white/14 hover:bg-white/6 hover:text-white"
                  )}
                  onClick={() => openFile(tab.path)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium">{tab.name || tab.path}</p>
                    {tab.dirty ? <StatusBadge tone="warning">dirty</StatusBadge> : null}
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-400">{tab.path}</p>
                </button>
              ))
            ) : (
              <EmptyState
                icon={FolderOpen}
                title="No open files"
                description="Open files from the tree and Helix will keep them in working context."
              />
            )}
          </div>
        ) : null}

        {leftPanel === "memory" ? (
          <div className="space-y-2">
            {memoryEntries.length ? (
              memoryEntries.map((entry) => (
                <div key={entry.id || `${entry.title}-${entry.createdAt}`} className="rounded-2xl border border-white/8 bg-black/20 px-3 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium text-white">{entry.title}</p>
                    <StatusBadge tone="neutral">{entry.kind}</StatusBadge>
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-300">{entry.content}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <Clock3 className="h-3.5 w-3.5" />
                    <span>{formatTimestamp(entry.createdAt)}</span>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState
                icon={Sparkles}
                title="No memory yet"
                description="Store project rules, preferences, and recurring fixes so Helix can reuse them."
              />
            )}
          </div>
        ) : null}

        {leftPanel === "chats" ? (
          <div className="space-y-2">
            {chatMessages.length ? (
              [...chatMessages].reverse().map((item) => (
                <div key={item.id} className="rounded-2xl border border-white/8 bg-black/20 px-3 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-white">
                      {item.role === "assistant" ? "Helix" : "You"}
                    </p>
                    <StatusBadge tone={item.role === "assistant" ? "accent" : "neutral"}>
                      {formatTimestamp(item.timestamp)}
                    </StatusBadge>
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-300">{item.content}</p>
                  {item.meta ? <p className="mt-2 text-xs text-slate-500">{item.meta}</p> : null}
                </div>
              ))
            ) : (
              <EmptyState
                icon={MessageSquareText}
                title="No chat yet"
                description="Open Chat mode and your conversation with Helix will show up here."
              />
            )}
          </div>
        ) : null}
      </div>
    </Surface>
  );
}
