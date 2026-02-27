"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { Terminal } from "@xterm/xterm";
import type { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

/* ─── Dark theme (fennec charcoal palette) ───────────────── */

const TERMINAL_THEME = {
  background: "#1a1a1a",
  foreground: "#e0e0e0",
  cursor: "#e0e0e0",
  cursorAccent: "#1a1a1a",
  selectionBackground: "rgba(255, 255, 255, 0.15)",
  black: "#1a1a1a",
  red: "#e74c3c",
  green: "#2ecc71",
  yellow: "#f1c40f",
  blue: "#3498db",
  magenta: "#9b59b6",
  cyan: "#1abc9c",
  white: "#ecf0f1",
  brightBlack: "#555555",
  brightRed: "#e74c3c",
  brightGreen: "#2ecc71",
  brightYellow: "#f1c40f",
  brightBlue: "#3498db",
  brightMagenta: "#9b59b6",
  brightCyan: "#1abc9c",
  brightWhite: "#ffffff",
};

/* ─── Types ──────────────────────────────────────────────── */

export interface XtermTerminalHandle {
  write: (data: string) => void;
  writeln: (data: string) => void;
  writeMessage: (data: string) => void;
  clear: () => void;
  focus: () => void;
  blur: () => void;
  getSelection: () => string | undefined;
  cols: () => number | undefined;
  rows: () => number | undefined;
  fit: () => void;
}

export interface XtermTerminalProps {
  onData?: (data: string) => void;
  onResize?: (cols: number, rows: number) => void;
  disabled?: boolean;
  className?: string;
}

/* ─── Component ──────────────────────────────────────────── */

export const XtermTerminal = forwardRef<
  XtermTerminalHandle,
  XtermTerminalProps
>(({ onData, onResize, disabled = false, className = "" }, ref) => {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const dataDisposableRef = useRef<{ dispose: () => void } | null>(null);
  const instanceId = useRef(`xterm-${Date.now()}-${Math.random()}`).current;
  const isInitializedRef = useRef(false);

  /* ─── Initialize terminal ────────────────────────────── */

  useEffect(() => {
    if (!terminalRef.current || isInitializedRef.current) {
      return;
    }

    isInitializedRef.current = true;

    let cleanupFn: (() => void) | undefined;

    const initTerminal = async () => {
      const { Terminal } = await import("@xterm/xterm");
      const { FitAddon } = await import("@xterm/addon-fit");
      const { WebLinksAddon } = await import("@xterm/addon-web-links");

      if (!terminalRef.current) {
        return;
      }

      // Clear any existing content to prevent duplicates
      terminalRef.current.innerHTML = "";

      const terminal = new Terminal({
        cursorBlink: true,
        fontSize: 14,
        fontFamily:
          '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
        cols: 80,
        rows: 24,
        theme: TERMINAL_THEME,
      });

      const fitAddon = new FitAddon();
      const webLinksAddon = new WebLinksAddon();
      terminal.loadAddon(fitAddon);
      terminal.loadAddon(webLinksAddon);

      terminal.open(terminalRef.current);

      xtermRef.current = terminal;
      fitAddonRef.current = fitAddon;

      // Fit after terminal is ready and DOM is settled
      requestAnimationFrame(() => {
        setTimeout(() => {
          try {
            if (
              fitAddonRef.current &&
              xtermRef.current &&
              terminalRef.current
            ) {
              fitAddon.fit();
            }
          } catch (e) {
            console.warn("Initial fit failed, will retry on resize", e);
          }
        }, 0);
      });

      // Handle window resize
      const handleResize = () => {
        try {
          if (fitAddonRef.current && xtermRef.current && terminalRef.current) {
            fitAddonRef.current.fit();
          }
        } catch (e) {
          console.warn("Fit failed on resize", e);
        }
      };
      window.addEventListener("resize", handleResize);

      // Handle container resize with ResizeObserver
      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (
          entry &&
          entry.contentRect.width > 0 &&
          entry.contentRect.height > 0
        ) {
          handleResize();
        }
      });
      resizeObserver.observe(terminalRef.current);

      cleanupFn = () => {
        window.removeEventListener("resize", handleResize);
        resizeObserver.disconnect();
        if (xtermRef.current) {
          xtermRef.current.dispose();
          xtermRef.current = null;
        }
        fitAddonRef.current = null;
        if (terminalRef.current) {
          terminalRef.current.innerHTML = "";
        }
        isInitializedRef.current = false;
      };
    };

    void initTerminal();

    return () => {
      cleanupFn?.();
    };
  }, []);

  /* ─── Handle data input ──────────────────────────────── */

  useEffect(() => {
    if (!xtermRef.current) return;

    const terminal = xtermRef.current;

    if (dataDisposableRef.current) {
      dataDisposableRef.current.dispose();
      dataDisposableRef.current = null;
    }

    terminal.options.disableStdin = disabled;

    if (!disabled && onData) {
      dataDisposableRef.current = terminal.onData(onData);
    }

    return () => {
      if (dataDisposableRef.current) {
        dataDisposableRef.current.dispose();
        dataDisposableRef.current = null;
      }
    };
  }, [disabled, onData]);

  /* ─── Handle resize events ───────────────────────────── */

  useEffect(() => {
    if (!xtermRef.current || !onResize) return;

    const terminal = xtermRef.current;

    let resizeTimeout: ReturnType<typeof setTimeout>;
    const disposable = terminal.onResize((size) => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        onResize(size.cols, size.rows);
      }, 300);
    });

    return () => {
      clearTimeout(resizeTimeout);
      disposable.dispose();
    };
  }, [onResize]);

  /* ─── Imperative handle ──────────────────────────────── */

  useImperativeHandle(
    ref,
    () => ({
      write: (data: string) => xtermRef.current?.write(data),
      writeln: (data: string) => xtermRef.current?.writeln(data),
      writeMessage: (data: string) => {
        if (xtermRef.current?.buffer.active.cursorX !== 0) {
          xtermRef.current?.writeln("");
        }
        xtermRef.current?.writeln(`\x1b[2m${data}\x1b[0m`);
      },
      clear: () => xtermRef.current?.clear(),
      focus: () => xtermRef.current?.focus(),
      blur: () => xtermRef.current?.blur(),
      getSelection: () => xtermRef.current?.getSelection(),
      cols: () => xtermRef.current?.cols,
      rows: () => xtermRef.current?.rows,
      fit: () => {
        try {
          fitAddonRef.current?.fit();
        } catch (e) {
          console.warn("Failed to fit terminal", e);
        }
      },
    }),
    [],
  );

  /* ─── Render ─────────────────────────────────────────── */

  return (
    <div
      ref={terminalRef}
      className={`xterm-container ${className}`}
      data-terminal-instance={instanceId}
      onClick={() => xtermRef.current?.focus()}
      style={{
        cursor: "text",
        height: "100%",
        width: "100%",
        position: "relative",
      }}
    />
  );
});

XtermTerminal.displayName = "XtermTerminal";
