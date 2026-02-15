"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import "@xterm/xterm/css/xterm.css";
import { cn } from "@/lib/utils";
import { X, RotateCw, Wifi, WifiOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useSandboxTerminal,
  type TerminalConnectionState,
} from "@/hooks/use-sandbox-terminal";

// ─── Types ────────────────────────────────────────────────────────────────────

interface TerminalSidePanelProps {
  threadId: string;
  sandboxId?: string | null;
  sandboxProvider?: string | null;
  onClose?: () => void;
  className?: string;
}

// ─── Connection state indicator ───────────────────────────────────────────────

function ConnectionState({ state }: { state: TerminalConnectionState }) {
  switch (state) {
    case "connected":
      return (
        <div className="flex items-center gap-1">
          <Wifi className="h-3 w-3 text-emerald-400" />
          <span className="text-[10px] text-emerald-400">Connected</span>
        </div>
      );
    case "connecting":
      return (
        <div className="flex items-center gap-1">
          <Loader2 className="h-3 w-3 text-yellow-400 animate-spin" />
          <span className="text-[10px] text-yellow-400">Connecting...</span>
        </div>
      );
    case "reconnecting":
      return (
        <div className="flex items-center gap-1">
          <RotateCw className="h-3 w-3 text-yellow-400 animate-spin" />
          <span className="text-[10px] text-yellow-400">Reconnecting...</span>
        </div>
      );
    case "error":
      return (
        <div className="flex items-center gap-1">
          <WifiOff className="h-3 w-3 text-red-400" />
          <span className="text-[10px] text-red-400">Error</span>
        </div>
      );
    case "disconnected":
    default:
      return (
        <div className="flex items-center gap-1">
          <WifiOff className="h-3 w-3 text-muted-foreground/40" />
          <span className="text-[10px] text-muted-foreground/40">
            Disconnected
          </span>
        </div>
      );
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export function TerminalSidePanel({
  threadId,
  sandboxId,
  sandboxProvider,
  onClose,
  className,
}: TerminalSidePanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<HTMLDivElement>(null);
  const [initialized, setInitialized] = useState(false);
  const xtermRef = useRef<{
    terminal: import("@xterm/xterm").Terminal;
    fitAddon: import("@xterm/addon-fit").FitAddon;
  } | null>(null);

  // ── Sandbox terminal WebSocket hook ──────────────────────────

  const {
    connectionState,
    connect,
    disconnect,
    sendInput,
    resize,
    onData,
    onDisconnected,
  } = useSandboxTerminal({
    sandboxId: sandboxId ?? null,
    sandboxProvider: sandboxProvider ?? null,
    threadId,
    enabled: !!sandboxId,
  });

  // ── Lazy-load xterm.js on first mount ────────────────────────

  const initTerminal = useCallback(async () => {
    if (initialized || !terminalRef.current) return;

    try {
      const [{ Terminal }, { FitAddon }] = await Promise.all([
        import("@xterm/xterm"),
        import("@xterm/addon-fit"),
      ]);

      const fitAddon = new FitAddon();
      const terminal = new Terminal({
        cursorBlink: true,
        fontSize: 12,
        fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
        theme: {
          background: "#0a0a0a",
          foreground: "#e4e4e7",
          cursor: "#FF6B2B",
          selectionBackground: "#FF6B2B33",
          black: "#18181b",
          red: "#f87171",
          green: "#4ade80",
          yellow: "#facc15",
          blue: "#60a5fa",
          magenta: "#c084fc",
          cyan: "#22d3ee",
          white: "#e4e4e7",
          brightBlack: "#52525b",
          brightRed: "#fca5a5",
          brightGreen: "#86efac",
          brightYellow: "#fde68a",
          brightBlue: "#93c5fd",
          brightMagenta: "#d8b4fe",
          brightCyan: "#67e8f9",
          brightWhite: "#fafafa",
        },
        allowProposedApi: true,
      });

      terminal.loadAddon(fitAddon);
      terminal.open(terminalRef.current);

      requestAnimationFrame(() => {
        try {
          fitAddon.fit();
        } catch {
          // fit can fail if element not visible yet
        }
      });

      // Welcome message
      terminal.writeln("\x1b[38;2;255;107;43m█▀▀ █▀▀ █▄░█ █▄░█ █▀▀ █▀▀\x1b[0m");
      terminal.writeln("\x1b[38;2;255;107;43m█▀░ ██▄ █░▀█ █░▀█ ██▄ █▄▄\x1b[0m");
      terminal.writeln("");

      if (sandboxId) {
        terminal.writeln("\x1b[90mConnecting to sandbox terminal...\x1b[0m");
      } else {
        terminal.writeln(
          "\x1b[90mNo sandbox running. Start a task to provision a sandbox.\x1b[0m",
        );
      }
      terminal.writeln("");

      xtermRef.current = { terminal, fitAddon };
      setInitialized(true);
    } catch (err) {
      console.error("Failed to initialize xterm.js:", err);
    }
  }, [initialized, sandboxId]);

  // ── Mount terminal ───────────────────────────────────────────

  useEffect(() => {
    initTerminal();
    return () => {
      if (xtermRef.current) {
        xtermRef.current.terminal.dispose();
        xtermRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Wire xterm to WebSocket once initialized ─────────────────

  useEffect(() => {
    if (!initialized || !xtermRef.current) return;

    const terminal = xtermRef.current.terminal;

    // Forward user input to sandbox PTY
    const inputDisposable = terminal.onData((data) => {
      sendInput(data);
    });

    // Receive PTY output and write to terminal
    const unsubData = onData((data) => {
      terminal.write(data);
    });

    // Handle disconnect messages
    const unsubDisconnected = onDisconnected((reason, message) => {
      terminal.writeln("");
      terminal.writeln(
        `\x1b[33m⚠ ${message ?? `Terminal disconnected: ${reason}`}\x1b[0m`,
      );
    });

    return () => {
      inputDisposable.dispose();
      unsubData();
      unsubDisconnected();
    };
  }, [initialized, sendInput, onData, onDisconnected]);

  // ── Auto-connect when sandbox is available ──────────────────

  useEffect(() => {
    if (initialized && sandboxId && connectionState === "disconnected") {
      connect();
    }
  }, [initialized, sandboxId, connectionState, connect]);

  // ── Resize handling with debounce ───────────────────────────

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !initialized) return;

    let resizeTimeout: ReturnType<typeof setTimeout>;

    const observer = new ResizeObserver(() => {
      if (!xtermRef.current) return;
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        if (!xtermRef.current) return;
        try {
          xtermRef.current.fitAddon.fit();
          const { cols, rows } = xtermRef.current.terminal;
          resize(cols, rows);
        } catch {
          // ignore fit errors during transitions
        }
      }, 100);
    });

    observer.observe(container);
    return () => {
      clearTimeout(resizeTimeout);
      observer.disconnect();
    };
  }, [initialized, resize]);

  // ── Cleanup WebSocket on unmount ────────────────────────────

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return (
    <div
      ref={containerRef}
      className={cn("flex flex-col h-full overflow-hidden", className)}
    >
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border/20 bg-muted/30 shrink-0">
        <span className="text-[11px] font-mono text-muted-foreground font-medium">
          Terminal
        </span>
        <ConnectionState state={connectionState} />
        <div className="flex-1" />

        {/* Reconnect button when disconnected */}
        {connectionState === "disconnected" && sandboxId && (
          <Button
            variant="ghost"
            size="sm"
            onClick={connect}
            className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground gap-1"
          >
            <RotateCw className="h-2.5 w-2.5" />
            Reconnect
          </Button>
        )}

        {onClose && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-5 w-5 p-0 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>

      {/* ── Terminal container ────────────────────────────────────────── */}
      <div ref={terminalRef} className="flex-1 min-h-0 bg-[#0a0a0a]" />
    </div>
  );
}
