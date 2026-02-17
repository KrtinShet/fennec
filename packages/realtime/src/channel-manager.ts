import type { ChannelId, RealtimeEvent, RealtimeMessage } from "./types";
import { parseChannelId } from "./types";

/** Minimal WebSocket interface to avoid hard dependency on `ws` package. */
export interface RealtimeSocket {
  send(data: string): void;
  close(): void;
  readyState: number;
  ping?(): void;
  on?(event: string, listener: (...args: unknown[]) => void): void;
}

interface ConnectionInfo {
  channels: Set<string>;
  lastPong: number;
  lastActivity: number;
}

const HEARTBEAT_INTERVAL_MS = 30_000;
const STALE_TIMEOUT_MS = 90_000;
const IDLE_CHECK_INTERVAL_MS = 60_000;
const SANDBOX_IDLE_MS = 5 * 60_000;
const THREAD_IDLE_MS = 30 * 60_000;

export class ChannelManager {
  private channels = new Map<string, Set<RealtimeSocket>>();
  private connections = new Map<RealtimeSocket, ConnectionInfo>();
  private channelLastActivity = new Map<string, number>();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private idleTimer: ReturnType<typeof setInterval> | null = null;

  // ─── Connection management ──────────────────────────────

  join(channelId: ChannelId, ws: RealtimeSocket): void {
    // Channel set
    let subs = this.channels.get(channelId);
    if (!subs) {
      subs = new Set();
      this.channels.set(channelId, subs);
    }
    subs.add(ws);

    // Connection tracking
    let info = this.connections.get(ws);
    if (!info) {
      info = {
        channels: new Set(),
        lastPong: Date.now(),
        lastActivity: Date.now(),
      };
      this.connections.set(ws, info);
    }
    info.channels.add(channelId);

    this.touchChannel(channelId);
    console.log(
      `[realtime] join channel=${channelId} connections=${subs.size}`,
    );
  }

  leave(channelId: ChannelId, ws: RealtimeSocket): void {
    const subs = this.channels.get(channelId);
    if (subs) {
      subs.delete(ws);
      if (subs.size === 0) this.channels.delete(channelId);
    }

    const info = this.connections.get(ws);
    if (info) {
      info.channels.delete(channelId);
      if (info.channels.size === 0) this.connections.delete(ws);
    }

    console.log(
      `[realtime] leave channel=${channelId} connections=${subs?.size ?? 0}`,
    );
  }

  leaveAll(ws: RealtimeSocket): void {
    const info = this.connections.get(ws);
    if (!info) return;

    for (const channelId of info.channels) {
      const subs = this.channels.get(channelId);
      if (subs) {
        subs.delete(ws);
        if (subs.size === 0) this.channels.delete(channelId);
      }
    }
    this.connections.delete(ws);
    console.log("[realtime] connection removed from all channels");
  }

  // ─── Broadcasting ───────────────────────────────────────

  broadcast(channelId: ChannelId, event: RealtimeEvent): void {
    const subs = this.channels.get(channelId);
    if (!subs || subs.size === 0) return;

    this.touchChannel(channelId);

    const message: RealtimeMessage = {
      channel: channelId,
      event,
      timestamp: new Date().toISOString(),
    };
    const payload = JSON.stringify(message);

    let sent = 0;
    for (const ws of subs) {
      // readyState 1 = OPEN
      if (ws.readyState === 1) {
        ws.send(payload);
        sent++;
      }
    }
    console.log(
      `[realtime] broadcast channel=${channelId} sent=${sent}/${subs.size}`,
    );
  }

  // ─── Query ──────────────────────────────────────────────

  getConnectionCount(channelId?: ChannelId): number {
    if (channelId) return this.channels.get(channelId)?.size ?? 0;
    return this.connections.size;
  }

  getChannels(): string[] {
    return Array.from(this.channels.keys());
  }

  // ─── Heartbeat ──────────────────────────────────────────

  startHeartbeat(): void {
    if (this.heartbeatTimer) return;

    this.heartbeatTimer = setInterval(() => {
      try {
        const now = Date.now();

        for (const [ws, info] of this.connections) {
          if (now - info.lastPong > STALE_TIMEOUT_MS) {
            console.log(
              "[realtime] closing stale connection (missed heartbeats)",
            );
            this.leaveAll(ws);
            ws.close();
            continue;
          }
          ws.ping?.();
        }
      } catch (err) {
        console.error("[realtime] heartbeat error:", err);
      }
    }, HEARTBEAT_INTERVAL_MS);

    console.log("[realtime] heartbeat started");
  }

  stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
      console.log("[realtime] heartbeat stopped");
    }
  }

  /** Call when a pong is received from a connection. */
  recordPong(ws: RealtimeSocket): void {
    const info = this.connections.get(ws);
    if (info) info.lastPong = Date.now();
  }

  // ─── Idle cleanup ───────────────────────────────────────

  startIdleCleanup(): void {
    if (this.idleTimer) return;

    this.idleTimer = setInterval(() => {
      try {
        const now = Date.now();

        for (const [channelId, subs] of this.channels) {
          // Remove empty channels
          if (subs.size === 0) {
            this.channels.delete(channelId);
            this.channelLastActivity.delete(channelId);
            continue;
          }

          const parsed = parseChannelId(channelId);
          if (!parsed) continue;

          // User channels never auto-remove
          if (parsed.type === "user") continue;

          const lastActivity = this.channelLastActivity.get(channelId) ?? now;
          const idleMs = now - lastActivity;
          const threshold =
            parsed.type === "sandbox" ? SANDBOX_IDLE_MS : THREAD_IDLE_MS;

          if (idleMs > threshold) {
            console.log(
              `[realtime] idle cleanup channel=${channelId} idle=${Math.round(idleMs / 1000)}s`,
            );
            // Close all connections in this channel
            for (const ws of subs) {
              this.leaveAll(ws);
              ws.close();
            }
            this.channels.delete(channelId);
            this.channelLastActivity.delete(channelId);
          }
        }
      } catch (err) {
        console.error("[realtime] idle cleanup error:", err);
      }
    }, IDLE_CHECK_INTERVAL_MS);

    console.log("[realtime] idle cleanup started");
  }

  stopIdleCleanup(): void {
    if (this.idleTimer) {
      clearInterval(this.idleTimer);
      this.idleTimer = null;
      console.log("[realtime] idle cleanup stopped");
    }
  }

  // ─── Lifecycle ──────────────────────────────────────────

  destroy(): void {
    this.stopHeartbeat();
    this.stopIdleCleanup();

    for (const [ws] of this.connections) {
      ws.close();
    }
    this.channels.clear();
    this.connections.clear();
    this.channelLastActivity.clear();
    console.log("[realtime] destroyed");
  }

  // ─── Internal ───────────────────────────────────────────

  private touchChannel(channelId: string): void {
    this.channelLastActivity.set(channelId, Date.now());
  }
}
