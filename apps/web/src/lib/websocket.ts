/**
 * WebSocket client with automatic reconnection, exponential backoff,
 * and offline message queuing.
 */

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  | "reconnecting";

export interface WebSocketClientOptions {
  /** WebSocket URL. Defaults to ws://localhost:8000/ws */
  url?: string;
  /** Max reconnection delay in ms. Default 30000 (30s). */
  maxReconnectDelay?: number;
  /** Base reconnection delay in ms. Default 1000 (1s). */
  baseReconnectDelay?: number;
  /** Called when connection status changes. */
  onStatusChange?: (status: ConnectionStatus) => void;
  /** Called when a message is received. */
  onMessage?: (data: unknown) => void;
}

const DEFAULT_URL = (() => {
  const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9090";
  return api.replace(/^http/, "ws") + "/ws";
})();

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private _status: ConnectionStatus = "disconnected";
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private messageQueue: string[] = [];
  private destroyed = false;

  private readonly url: string;
  private readonly maxDelay: number;
  private readonly baseDelay: number;
  private readonly onStatusChange?: (status: ConnectionStatus) => void;
  private readonly onMessage?: (data: unknown) => void;

  constructor(options: WebSocketClientOptions = {}) {
    this.url = options.url || DEFAULT_URL;
    this.maxDelay = options.maxReconnectDelay ?? 30_000;
    this.baseDelay = options.baseReconnectDelay ?? 1_000;
    this.onStatusChange = options.onStatusChange;
    this.onMessage = options.onMessage;
  }

  get status(): ConnectionStatus {
    return this._status;
  }

  /** Connect (or reconnect) to the WebSocket server. */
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
      this.flushQueue();
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.onMessage?.(data);
      } catch {
        // Non-JSON message — pass raw
        this.onMessage?.(event.data);
      }
    };

    this.ws.onclose = () => {
      if (!this.destroyed) {
        this.setStatus("reconnecting");
        this.scheduleReconnect();
      }
    };

    this.ws.onerror = () => {
      // onclose will fire after onerror, so reconnect is handled there
    };
  }

  /** Send a message. If disconnected, the message is queued for later. */
  send(data: unknown): void {
    const payload = typeof data === "string" ? data : JSON.stringify(data);

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(payload);
    } else {
      this.messageQueue.push(payload);
    }
  }

  /** Permanently close the connection and stop reconnecting. */
  destroy(): void {
    this.destroyed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.cleanup();
    this.setStatus("disconnected");
  }

  // ── Internal ──────────────────────────────────────────────────────

  private setStatus(status: ConnectionStatus): void {
    if (this._status !== status) {
      this._status = status;
      this.onStatusChange?.(status);
    }
  }

  private cleanup(): void {
    if (this.ws) {
      // Remove handlers before closing to prevent triggering reconnect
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

    // Exponential backoff: 1s, 2s, 4s, 8s, ... capped at maxDelay
    const delay = Math.min(
      this.baseDelay * Math.pow(2, this.reconnectAttempt),
      this.maxDelay,
    );
    this.reconnectAttempt++;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private flushQueue(): void {
    while (this.messageQueue.length > 0) {
      const msg = this.messageQueue.shift()!;
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(msg);
      } else {
        // Put it back and stop — connection dropped again
        this.messageQueue.unshift(msg);
        break;
      }
    }
  }
}
