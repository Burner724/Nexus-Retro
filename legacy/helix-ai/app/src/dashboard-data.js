export const initialBootstrap = {
  projectName: "Helix AI",
  route: "Booting",
  statusText: "Starting",
  learningRule: "Learns only from approved notes, images, and VS Code context.",
  startup: {
    online: true,
    execute: false,
    mode: "vps",
    remoteHost: "http://127.0.0.1:11435",
    port: "2222",
    introDurationMs: 180
  },
  brains: [],
  services: []
};

export const actionTiles = [
  { id: "check", label: "Check", summary: "Health" },
  { id: "score", label: "Score", summary: "Leaderboard" },
  { id: "memory", label: "Memory", summary: "Stored context" },
  { id: "sync", label: "Sync", summary: "Public knowledge" },
  { id: "setup", label: "Setup", summary: "VPS prep" },
  { id: "tunnel", label: "Tunnel", summary: "SSH bridge" },
  { id: "rebuild", label: "Rebuild", summary: "Desktop package" },
  { id: "deploy", label: "Deploy", summary: "Desktop shortcut" },
  { id: "update", label: "Update", summary: "Refresh app" }
];

export const portalItems = [
  { id: "chat", label: "Chat", icon: "chat" },
  { id: "runtime", label: "Runtime", icon: "chip" },
  { id: "learning", label: "Learning", icon: "memory" },
  { id: "tools", label: "Tools", icon: "bolt" },
  { id: "console", label: "Console", icon: "terminal" },
  { id: "brains", label: "Brains", icon: "network" },
  { id: "specs", label: "Specs", icon: "monitor" }
];

export function buildRuntime(payload) {
  return {
    online: payload.startup.online,
    execute: payload.startup.execute,
    mode: payload.startup.mode,
    remoteHost: payload.startup.remoteHost || "http://127.0.0.1:11435",
    topic: "AI control panel"
  };
}
