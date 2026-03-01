"use client";

import { XtermTerminal } from "@/components/terminal/xterm-terminal";
import { useTerminal } from "@/hooks/use-terminal";

/* ─── Status indicator ───────────────────────────────────── */

function StatusDot({ status }: { status: string }) {
  const color =
    status === "connected"
      ? "bg-green-500"
      : status === "connecting"
        ? "bg-yellow-500 animate-pulse-dot"
        : status === "error"
          ? "bg-fennec-red-500"
          : "bg-text-muted/40";

  return <span className={`inline-block h-2 w-2 rounded-full ${color}`} />;
}

/* ─── Page ───────────────────────────────────────────────── */

export default function TerminalPage() {
  const {
    terminalRef,
    status,
    sessionInfo,
    connect,
    disconnect,
    onData,
    onResize,
  } = useTerminal({ autoConnect: true });

  const isConnected = status === "connected";

  return (
    <div className="flex h-full flex-col">
      {/* Header bar */}
      <div className="flex h-10 items-center justify-between border-b border-border-default bg-bg-page px-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-text-primary">Terminal</span>

          {isConnected && sessionInfo.pid && (
            <span className="rounded bg-bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
              PID: {sessionInfo.pid}
            </span>
          )}

          {isConnected && sessionInfo.shell && (
            <span className="rounded bg-bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
              {sessionInfo.shell}
            </span>
          )}

          {isConnected && sessionInfo.cwd && (
            <span className="max-w-[300px] truncate rounded bg-bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
              {sessionInfo.cwd}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <StatusDot status={status} />
            <span className="text-[11px] text-text-muted">{status}</span>
          </div>

          {isConnected ? (
            <button
              onClick={disconnect}
              className="rounded-md border border-border-default bg-bg-surface px-2.5 py-1 text-[11px] text-text-secondary transition-colors hover:border-fennec-red-500/50 hover:text-fennec-red-400"
            >
              Disconnect
            </button>
          ) : status === "disconnected" || status === "error" ? (
            <button
              onClick={connect}
              className="rounded-md border border-border-default bg-bg-surface px-2.5 py-1 text-[11px] text-text-secondary transition-colors hover:border-teal-500/50 hover:text-teal-400"
            >
              Connect
            </button>
          ) : null}
        </div>
      </div>

      {/* Terminal fills remaining space */}
      <div className="flex-1 bg-[#1a1a1a]">
        <XtermTerminal
          ref={terminalRef}
          onData={onData}
          onResize={onResize}
          disabled={!isConnected}
          className="h-full w-full"
        />
      </div>
    </div>
  );
}
