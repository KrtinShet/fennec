/**
 * Channel-aware WebSocket client with automatic reconnection,
 * exponential backoff, typed event subscriptions, and ping/pong.
 */

import type { RealtimeMessage, RealtimeEvent } from "@fennec/realtime";

// ─── Types ───────────────────────────────────────────────────

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  | "reconnecting"
  | "error";

export type EventCallback<T = RealtimeEvent> = (event: T) => void;
export type StatusCallback = (status: ConnectionStatus) => void;

export interface RealtimeConnection {
  readonly status: ConnectionStatus;
  subscribe<T extends RealtimeEvent = RealtimeEvent>(
    eventType: string,
    callback: EventCallback<T>,
  ): () => void;
  onStatusChange(callback: StatusCallback): () => void;
  send(data: Record<string, unknown>): void;
  close(): void;
}

// ─── Helpers ─────────────────────────────────────────────────

const MAX_RECONNECT_ATTEMPTS = 10;
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;

export function getWsBaseUrl(): string {
  const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8889";
  return api.replace(/^http/, "ws");
}

function backoffDelay(attempt: number): number {
  const base = Math.min(BASE_DELAY_MS * Math.pow(2, attempt), MAX_DELAY_MS);
  // Add random jitter (±25%)
  const jitter = base * 0.25 * (Math.random() * 2 - 1);
  return Math.max(0, base + jitter);
}

// ─── Connection Implementation ───────────────────────────────

class RealtimeConnectionImpl implements RealtimeConnection {
  private ws: WebSocket | null = null;
  private _status: ConnectionStatus = "disconnected";
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  /** event type → set of callbacks */
  private subscribers = new Map<string, Set<EventCallback<never>>>();
  /** wildcard subscribers that receive all events */
  private wildcardSubscribers = new Set<EventCallback<never>>();
  private statusSubscribers = new Set<StatusCallback>();

  constructor(private readonly url: string) {}

  get status(): ConnectionStatus {
    return this._status;
  }

  connect(): void {
    if (this.destroyed) return;
    this.cleanup();
    this.setStatus("connecting");

    try {
      this.ws = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.setStatus("connected");
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // Respond to server pings
        if (data.type === "ping") {
          this.ws?.send(JSON.stringify({ type: "pong" }));
          return;
        }

        // Parse as RealtimeMessage
        const msg = data as RealtimeMessage;
        if (msg.event) {
          this.dispatch(msg.event);
        }
      } catch {
        // Ignore non-JSON messages
      }
    };

    this.ws.onclose = () => {
      if (!this.destroyed) {
        this.setStatus("reconnecting");
        this.scheduleReconnect();
      }
    };

    this.ws.onerror = () => {
      // onclose fires after onerror
    };
  }

  subscribe<T extends RealtimeEvent = RealtimeEvent>(
    eventType: string,
    callback: EventCallback<T>,
  ): () => void {
    const cb = callback as EventCallback<never>;
    if (eventType === "*") {
      this.wildcardSubscribers.add(cb);
      return () => this.wildcardSubscribers.delete(cb);
    }
    let set = this.subscribers.get(eventType);
    if (!set) {
      set = new Set();
      this.subscribers.set(eventType, set);
    }
    set.add(cb);
    return () => {
      set!.delete(cb);
      if (set!.size === 0) this.subscribers.delete(eventType);
    };
  }

  onStatusChange(callback: StatusCallback): () => void {
    this.statusSubscribers.add(callback);
    return () => this.statusSubscribers.delete(callback);
  }

  send(data: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  close(): void {
    this.destroyed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.cleanup();
    this.setStatus("disconnected");
  }

  // ── Internal ────────────────────────────────────────────────

  private setStatus(status: ConnectionStatus): void {
    if (this._status !== status) {
      this._status = status;
      this.statusSubscribers.forEach((cb) => cb(status));
    }
  }

  private dispatch(event: RealtimeEvent): void {
    const type = (event as { type?: string }).type;
    if (type) {
      const set = this.subscribers.get(type);
      set?.forEach((cb) => cb(event as never));
    }
    this.wildcardSubscribers.forEach((cb) => cb(event as never));
  }

  private cleanup(): void {
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      if (
        this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING
      ) {
        this.ws.close();
      }
      this.ws = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.destroyed) return;

    if (this.reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
      this.setStatus("error");
      return;
    }

    const delay = backoffDelay(this.reconnectAttempt);
    this.reconnectAttempt++;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }
}

// ─── Factory Functions ───────────────────────────────────────

/** Read JWT from fennec-jwt cookie if available, otherwise use provided token */
function getAuthToken(fallbackToken: string): string {
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/fennec-jwt=([^\s;]+)/);
    if (match?.[1]) return match[1];
  }
  return fallbackToken;
}

export function createThreadConnection(
  threadId: string,
  token: string,
): RealtimeConnection {
  const authToken = getAuthToken(token);
  const url = `${getWsBaseUrl()}/ws/thread/${threadId}?token=${encodeURIComponent(authToken)}`;
  const conn = new RealtimeConnectionImpl(url);
  conn.connect();
  return conn;
}

export function createUserConnection(token: string): RealtimeConnection {
  const authToken = getAuthToken(token);
  const url = `${getWsBaseUrl()}/ws/user?token=${encodeURIComponent(authToken)}`;
  const conn = new RealtimeConnectionImpl(url);
  conn.connect();
  return conn;
}

export function createSandboxConnection(
  sandboxId: string,
  provider: string,
  token: string,
): RealtimeConnection {
  const authToken = getAuthToken(token);
  const url = `${getWsBaseUrl()}/ws/sandbox/${sandboxId}/${provider}?token=${encodeURIComponent(authToken)}`;
  const conn = new RealtimeConnectionImpl(url);
  conn.connect();
  return conn;
}
