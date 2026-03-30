import { useEffect, useRef } from "react";
import "@xterm/xterm/css/xterm.css";

function normalizeTerminalText(value) {
  return String(value || "").replace(/\r?\n/g, "\r\n");
}

export default function XTermConsole({ events = [] }) {
  const hostRef = useRef(null);
  const terminalRef = useRef(null);
  const fitAddonRef = useRef(null);
  const resizeObserverRef = useRef(null);
  const lastEventIndexRef = useRef(0);

  useEffect(() => {
    let disposed = false;

    async function start() {
      const [{ Terminal }, { FitAddon }] = await Promise.all([
        import("@xterm/xterm"),
        import("@xterm/addon-fit")
      ]);

      if (disposed || !hostRef.current) {
        return;
      }

      const terminal = new Terminal({
        allowTransparency: true,
        convertEol: true,
        fontFamily: '"Cascadia Code", "JetBrains Mono", "Consolas", monospace',
        fontSize: 12.5,
        theme: {
          background: "#05070b",
          foreground: "#d6dde8",
          cursor: "#f97316",
          selectionBackground: "#4d1414",
          red: "#fb7185",
          brightRed: "#fca5a5"
        }
      });
      const fitAddon = new FitAddon();

      terminal.loadAddon(fitAddon);
      terminal.open(hostRef.current);
      fitAddon.fit();
      terminal.writeln("\u001b[1;31mHelix AI terminal ready\u001b[0m");

      terminalRef.current = terminal;
      fitAddonRef.current = fitAddon;

      const resizeObserver = new ResizeObserver(() => {
        try {
          fitAddon.fit();
        } catch {
          // Ignore resize race conditions while mounting.
        }
      });

      resizeObserver.observe(hostRef.current);
      resizeObserverRef.current = resizeObserver;
    }

    start();

    return () => {
      disposed = true;
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      fitAddonRef.current = null;
      terminalRef.current?.dispose();
      terminalRef.current = null;
    };
  }, []);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal) {
      return;
    }

    const nextEvents = events.slice(lastEventIndexRef.current);
    for (const entry of nextEvents) {
      terminal.write(normalizeTerminalText(entry.text));
    }
    lastEventIndexRef.current = events.length;
    fitAddonRef.current?.fit();
  }, [events]);

  return <div ref={hostRef} className="h-full min-h-[220px] w-full rounded-2xl bg-[#05070b]" />;
}
