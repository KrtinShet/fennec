import pg from "pg";

const BACKOFF_MS = [1000, 2000, 4000, 8000, 16000, 30000];

export interface PgNotifyClientOptions {
  connectionString: string;
  /** Window in milliseconds for missed notification recovery after reconnect (default: 5 min) */
  missedNotificationWindowMs?: number;
}

type NotificationHandler = (payload: unknown) => void;

/**
 * Low-level PostgreSQL LISTEN/NOTIFY client with automatic reconnection,
 * channel re-subscription, and missed notification detection.
 *
 * Unlike PgNotifyService (which implements IEventBus with typed FennecEvents),
 * this is a generic LISTEN/NOTIFY wrapper for inter-service communication.
 */
export class PgNotifyClient {
  private client: pg.Client | null = null;
  private readonly connectionString: string;
  private readonly missedNotificationWindowMs: number;
  private channels = new Set<string>();
  private handlers = new Map<string, Set<NotificationHandler>>();
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connected = false;
  private lastNotificationAt = Date.now();

  constructor(options: PgNotifyClientOptions) {
    this.connectionString = options.connectionString;
    this.missedNotificationWindowMs =
      options.missedNotificationWindowMs ?? 5 * 60 * 1000;
  }

  get isConnected(): boolean {
    return this.connected;
  }

  async connect(): Promise<void> {
    this.client = new pg.Client({
      connectionString: this.connectionString,
    });
    await this.client.connect();
    this.connected = true;
    this.reconnectAttempt = 0;
    this.lastNotificationAt = Date.now();

    this.client.on("notification", (msg) => this.handleNotification(msg));
    this.client.on("error", (err) => this.handleError(err));

    console.log("[pg-notify-client] Connected to PostgreSQL");
  }

  /**
   * Subscribe to a specific PG channel.
   * Returns an unsubscribe function.
   */
  subscribe(channel: string, handler: NotificationHandler): () => void {
    let set = this.handlers.get(channel);
    if (!set) {
      set = new Set();
      this.handlers.set(channel, set);
    }
    set.add(handler);

    // Auto-LISTEN if connected and not already listening
    if (this.connected && !this.channels.has(channel)) {
      void this.listen(channel).catch((err) => {
        console.error(
          `[pg-notify-client] Failed to LISTEN on "${channel}":`,
          err,
        );
      });
    }

    return () => {
      const s = this.handlers.get(channel);
      if (!s) return;
      s.delete(handler);
      if (s.size === 0) {
        this.handlers.delete(channel);
        if (this.connected && this.channels.has(channel)) {
          void this.unlisten(channel).catch((err) => {
            console.error(
              `[pg-notify-client] Failed to UNLISTEN on "${channel}":`,
              err,
            );
          });
        }
      }
    };
  }

  /**
   * Send a pg NOTIFY on the given channel with a JSON payload.
   */
  async notify(channel: string, payload: unknown): Promise<void> {
    if (!this.client || !this.connected) {
      throw new Error("[pg-notify-client] Not connected");
    }

    const json = JSON.stringify(payload);
    if (Buffer.byteLength(json, "utf8") > 7950) {
      throw new Error(
        `[pg-notify-client] Payload exceeds 7950 bytes for channel "${channel}"`,
      );
    }

    await this.client.query("SELECT pg_notify($1, $2)", [channel, json]);
  }

  async disconnect(): Promise<void> {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.client) {
      try {
        await this.client.end();
      } catch {
        // Already disconnected
      }
    }

    this.client = null;
    this.connected = false;
    this.channels.clear();
    this.handlers.clear();
  }

  // ─── Internal ──────────────────────────────────────────────────────

  private async listen(channel: string): Promise<void> {
    if (!this.client) throw new Error("[pg-notify-client] Not connected");
    await this.client.query(`LISTEN "${channel}"`);
    this.channels.add(channel);
  }

  private async unlisten(channel: string): Promise<void> {
    if (!this.client) throw new Error("[pg-notify-client] Not connected");
    await this.client.query(`UNLISTEN "${channel}"`);
    this.channels.delete(channel);
  }

  private handleNotification(msg: pg.Notification): void {
    this.lastNotificationAt = Date.now();

    if (!msg.payload) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(msg.payload);
    } catch {
      console.error(
        `[pg-notify-client] Failed to parse payload on channel "${msg.channel}"`,
      );
      return;
    }

    const handlers = this.handlers.get(msg.channel);
    if (!handlers || handlers.size === 0) return;

    for (const handler of handlers) {
      try {
        handler(parsed);
      } catch (err) {
        console.error(
          `[pg-notify-client] Handler error on channel "${msg.channel}":`,
          err,
        );
      }
    }
  }

  private handleError(err: Error): void {
    console.error("[pg-notify-client] PG connection error:", err.message);
    this.connected = false;

    const delay =
      BACKOFF_MS[Math.min(this.reconnectAttempt, BACKOFF_MS.length - 1)]!;
    this.reconnectAttempt++;

    console.log(
      `[pg-notify-client] Scheduling reconnect in ${delay}ms (attempt ${this.reconnectAttempt})`,
    );

    this.reconnectTimer = setTimeout(() => {
      void this.reconnect();
    }, delay);
  }

  private async reconnect(): Promise<void> {
    const disconnectedAt = this.lastNotificationAt;

    // Close existing client
    if (this.client) {
      try {
        await this.client.end();
      } catch {
        // Already disconnected
      }
      this.client = null;
    }

    try {
      await this.connect();

      // Re-subscribe all channels
      const channelsToRestore = [...this.channels];
      this.channels.clear();
      for (const ch of channelsToRestore) {
        await this.listen(ch);
      }

      const downtime = Date.now() - disconnectedAt;
      console.log(
        `[pg-notify-client] Reconnected, restored ${channelsToRestore.length} channel(s), downtime=${downtime}ms`,
      );

      // If we were disconnected within the recovery window, log it.
      // Missed notification recovery would query a notifications_log table
      // if one exists, but pg NOTIFY is inherently fire-and-forget.
      // Callers should use idempotent handlers and DB state checks.
      if (downtime <= this.missedNotificationWindowMs) {
        console.log(
          `[pg-notify-client] Downtime within recovery window (${this.missedNotificationWindowMs}ms). Handlers should re-check DB state for missed events.`,
        );
      } else {
        console.warn(
          `[pg-notify-client] Downtime exceeded recovery window (${downtime}ms > ${this.missedNotificationWindowMs}ms). Some notifications may have been lost.`,
        );
      }
    } catch (err) {
      console.error("[pg-notify-client] Reconnect failed:", err);
      this.handleError(err as Error);
    }
  }
}
