import type { ChannelManager } from "../channel-manager";
import type {
  ChannelId,
  SandboxPtyOutputEvent,
  SandboxPtyDisconnectedEvent,
  SandboxPtyConnectedEvent,
} from "../types";

// ─── PTY Session Tracking ────────────────────────────────────

interface PtySession {
  sandboxId: string;
  provider: string;
  cols: number;
  rows: number;
  lastActivity: number;
  idleTimer: ReturnType<typeof setTimeout> | null;
  warningTimer: ReturnType<typeof setTimeout> | null;
}

const PTY_IDLE_TIMEOUT_MS = 5 * 60_000; // 5 minutes
const PTY_IDLE_WARNING_MS = 4 * 60_000; // warn at 4 minutes

const activeSessions = new Map<string, PtySession>();

function channelId(sandboxId: string, provider: string): ChannelId {
  return `sandbox:${sandboxId}:${provider}` as ChannelId;
}

// ─── PTY Event Broadcasting ──────────────────────────────────

export function broadcastPtyOutput(
  channelManager: ChannelManager,
  sandboxId: string,
  provider: string,
  data: string,
): void {
  const session = activeSessions.get(sandboxId);
  if (session) {
    session.lastActivity = Date.now();
    resetIdleTimer(channelManager, sandboxId, provider);
  }

  const event: SandboxPtyOutputEvent = {
    type: "sandbox_pty_output",
    data,
    timestamp: new Date().toISOString(),
  };
  channelManager.broadcast(channelId(sandboxId, provider), event);
}

export function broadcastPtyConnected(
  channelManager: ChannelManager,
  sandboxId: string,
  provider: string,
  cols: number,
  rows: number,
): void {
  const event: SandboxPtyConnectedEvent = {
    type: "sandbox_pty_connected",
    cols,
    rows,
    timestamp: new Date().toISOString(),
  };
  channelManager.broadcast(channelId(sandboxId, provider), event);
}

export function broadcastPtyDisconnected(
  channelManager: ChannelManager,
  sandboxId: string,
  provider: string,
  reason: SandboxPtyDisconnectedEvent["reason"],
  message?: string,
): void {
  const event: SandboxPtyDisconnectedEvent = {
    type: "sandbox_pty_disconnected",
    reason,
    message,
    timestamp: new Date().toISOString(),
  };
  channelManager.broadcast(channelId(sandboxId, provider), event);
}

// ─── PTY Session Lifecycle ───────────────────────────────────

export function registerPtySession(
  channelManager: ChannelManager,
  sandboxId: string,
  provider: string,
  cols: number = 80,
  rows: number = 24,
): void {
  // Clean up existing session if any
  cleanupPtySession(channelManager, sandboxId, provider);

  const session: PtySession = {
    sandboxId,
    provider,
    cols,
    rows,
    lastActivity: Date.now(),
    idleTimer: null,
    warningTimer: null,
  };
  activeSessions.set(sandboxId, session);
  resetIdleTimer(channelManager, sandboxId, provider);
  broadcastPtyConnected(channelManager, sandboxId, provider, cols, rows);

  console.log(
    `[realtime] pty session registered sandbox=${sandboxId} provider=${provider} cols=${cols} rows=${rows}`,
  );
}

export function updatePtySize(
  sandboxId: string,
  cols: number,
  rows: number,
): void {
  const session = activeSessions.get(sandboxId);
  if (session) {
    session.cols = cols;
    session.rows = rows;
    session.lastActivity = Date.now();
    console.log(
      `[realtime] pty resize sandbox=${sandboxId} cols=${cols} rows=${rows}`,
    );
  }
}

export function recordPtyActivity(
  channelManager: ChannelManager,
  sandboxId: string,
  provider: string,
): void {
  const session = activeSessions.get(sandboxId);
  if (session) {
    session.lastActivity = Date.now();
    resetIdleTimer(channelManager, sandboxId, provider);
  }
}

export function cleanupPtySession(
  channelManager: ChannelManager,
  sandboxId: string,
  provider: string,
): void {
  const session = activeSessions.get(sandboxId);
  if (!session) return;

  if (session.idleTimer) {
    clearTimeout(session.idleTimer);
  }
  if (session.warningTimer) {
    clearTimeout(session.warningTimer);
  }
  activeSessions.delete(sandboxId);
  console.log(`[realtime] pty session cleaned up sandbox=${sandboxId}`);
}

export function getPtySession(sandboxId: string): PtySession | undefined {
  return activeSessions.get(sandboxId);
}

// ─── Idle Timer ──────────────────────────────────────────────

function resetIdleTimer(
  channelManager: ChannelManager,
  sandboxId: string,
  provider: string,
): void {
  const session = activeSessions.get(sandboxId);
  if (!session) return;

  if (session.idleTimer) {
    clearTimeout(session.idleTimer);
  }
  if (session.warningTimer) {
    clearTimeout(session.warningTimer);
  }

  // Warning at 4 minutes
  session.warningTimer = setTimeout(() => {
    const s = activeSessions.get(sandboxId);
    if (!s) return;
    const elapsed = Date.now() - s.lastActivity;
    if (elapsed >= PTY_IDLE_WARNING_MS) {
      broadcastPtyDisconnected(
        channelManager,
        sandboxId,
        provider,
        "idle",
        "Terminal will disconnect in 1 minute due to inactivity",
      );
    }
  }, PTY_IDLE_WARNING_MS);

  // Disconnect at 5 minutes
  session.idleTimer = setTimeout(() => {
    const s = activeSessions.get(sandboxId);
    if (!s) return;
    const elapsed = Date.now() - s.lastActivity;
    if (elapsed >= PTY_IDLE_TIMEOUT_MS) {
      broadcastPtyDisconnected(
        channelManager,
        sandboxId,
        provider,
        "idle",
        "Terminal disconnected due to inactivity",
      );
      cleanupPtySession(channelManager, sandboxId, provider);
    }
  }, PTY_IDLE_TIMEOUT_MS);
}
