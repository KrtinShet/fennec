import pg from "pg";
import type { FennecEvent } from "./events.types";
import type { PgEventBus, EventHandler, Unsubscribe } from "./event-bus.types";
import { channelFor } from "./channels";

const MAX_PAYLOAD_BYTES = 7950;
const BACKOFF_MS = [1000, 2000, 4000, 8000, 16000, 30000];

/**
 * PostgreSQL LISTEN/NOTIFY event bus for cross-process communication.
 *
 * Uses a dedicated `pg.Client` (not from pool) because LISTEN requires
 * a persistent connection that holds channel state.
 */
export class PgNotifyService implements PgEventBus {
  private client: pg.Client | null = null;
  private readonly connectionString: string;
  private channels = new Set<string>();
  private handlers = new Map<string, Set<EventHandler>>();
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connected = false;

  constructor(connectionString: string) {
    this.connectionString = connectionString;
  }

  get isConnected(): boolean {
    return this.connected;
  }

  async connect(): Promise<void> {
    this.client = new pg.Client({ connectionString: this.connectionString });
    await this.client.connect();
    this.connected = true;
    this.reconnectAttempt = 0;

    this.client.on("notification", (msg) => this.handleNotification(msg));
    this.client.on("error", (err) => this.handleError(err));

    console.log("[event-bus] Connected to PostgreSQL LISTEN/NOTIFY");
  }

  async listen(channel: string): Promise<void> {
    if (!this.client) throw new Error("PgNotifyService not connected");
    // LISTEN requires identifier quoting, not parameterised queries
    await this.client.query(`LISTEN "${channel}"`);
    this.channels.add(channel);
  }

  async unlisten(channel: string): Promise<void> {
    if (!this.client) throw new Error("PgNotifyService not connected");
    await this.client.query(`UNLISTEN "${channel}"`);
    this.channels.delete(channel);
  }

  async notify(channel: string, payload: FennecEvent): Promise<void> {
    if (!this.client) throw new Error("PgNotifyService not connected");

    const json = JSON.stringify(payload);
    if (Buffer.byteLength(json, "utf8") > MAX_PAYLOAD_BYTES) {
      throw new Error(
        `[event-bus] Payload exceeds ${MAX_PAYLOAD_BYTES} bytes (${Buffer.byteLength(json, "utf8")} bytes) for channel "${channel}"`,
      );
    }

    await this.client.query("SELECT pg_notify($1, $2)", [channel, json]);
  }

  // ─── IEventBus interface ─────────────────────────────────────

  async publish<T extends FennecEvent>(event: T): Promise<void> {
    const channel = resolveChannel(event);
    await this.notify(channel, event);
  }

  subscribe<K extends FennecEvent["type"]>(
    type: K,
    handler: EventHandler<Extract<FennecEvent, { type: K }>>,
  ): Unsubscribe {
    // For PgEventBus, subscribe auto-listens on the channel for this type
    const channel = resolveChannelForType(type);
    const wrappedHandler: EventHandler = async (event) => {
      if (event.type === type) {
        await (handler as EventHandler)(event);
      }
    };

    this.addHandler(channel, wrappedHandler);

    return () => {
      this.removeHandler(channel, wrappedHandler);
    };
  }

  subscribeAll(handler: EventHandler<FennecEvent>): Unsubscribe {
    // Subscribe to the global channels
    const channels = ["fennec:turns", "fennec:tasks"];
    for (const ch of channels) {
      this.addHandler(ch, handler);
    }

    return () => {
      for (const ch of channels) {
        this.removeHandler(ch, handler);
      }
    };
  }

  /**
   * Subscribe to a specific PG channel string directly.
   * Used by CompositeEventBus for bridging.
   */
  subscribeToChannel(channel: string, handler: EventHandler): Unsubscribe {
    this.addHandler(channel, handler);
    return () => {
      this.removeHandler(channel, handler);
    };
  }

  // ─── Internal ────────────────────────────────────────────────

  private addHandler(channel: string, handler: EventHandler): void {
    let set = this.handlers.get(channel);
    if (!set) {
      set = new Set();
      this.handlers.set(channel, set);
    }
    set.add(handler);

    // Auto-listen if connected and not already listening
    if (this.connected && !this.channels.has(channel)) {
      void this.listen(channel).catch((err) => {
        console.error(`[event-bus] Failed to LISTEN on "${channel}":`, err);
      });
    }
  }

  private removeHandler(channel: string, handler: EventHandler): void {
    const set = this.handlers.get(channel);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) {
      this.handlers.delete(channel);
      // Auto-unlisten if no handlers remain
      if (this.connected && this.channels.has(channel)) {
        void this.unlisten(channel).catch((err) => {
          console.error(`[event-bus] Failed to UNLISTEN on "${channel}":`, err);
        });
      }
    }
  }

  private handleNotification(msg: pg.Notification): void {
    if (!msg.payload) return;

    let event: FennecEvent;
    try {
      event = JSON.parse(msg.payload) as FennecEvent;
    } catch {
      console.error(
        `[event-bus] Failed to parse notification payload on channel "${msg.channel}"`,
      );
      return;
    }

    const handlers = this.handlers.get(msg.channel);
    if (!handlers || handlers.size === 0) return;

    for (const handler of handlers) {
      void handler(event).catch((err) => {
        console.error(
          `[event-bus] Handler error on channel "${msg.channel}":`,
          err,
        );
      });
    }
  }

  private handleError(err: Error): void {
    console.error("[event-bus] PG connection error:", err.message);
    this.connected = false;

    const delay =
      BACKOFF_MS[Math.min(this.reconnectAttempt, BACKOFF_MS.length - 1)]!;
    this.reconnectAttempt++;

    console.log(
      `[event-bus] Scheduling reconnect in ${delay}ms (attempt ${this.reconnectAttempt})`,
    );

    this.reconnectTimer = setTimeout(() => {
      void this.reconnect();
    }, delay);
  }

  async reconnect(): Promise<void> {
    // Close existing client silently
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

      // Re-register all channels
      const channelsToRestore = [...this.channels];
      this.channels.clear();
      for (const ch of channelsToRestore) {
        await this.listen(ch);
      }

      console.log(
        `[event-bus] Reconnected, restored ${channelsToRestore.length} channel(s)`,
      );
    } catch (err) {
      console.error("[event-bus] Reconnect failed:", err);
      this.handleError(err as Error);
    }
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
}

// ─── Helpers ───────────────────────────────────────────────────

/**
 * Resolve a FennecEvent to the correct PG NOTIFY channel.
 */
function resolveChannel(event: FennecEvent): string {
  switch (event.type) {
    case "turn_created":
    case "turn_status_changed":
    case "turn_completed":
      return channelFor("turns");
    case "task_queued":
    case "task_status_changed":
      return channelFor("tasks");
    case "execution_complete":
    case "sandbox_status_changed":
      return "payload" in event && "executionContextId" in event.payload
        ? channelFor("execution", event.payload.executionContextId)
        : channelFor("turns");
    case "daemon_message":
      return channelFor("conversation", event.payload.conversationId);
    case "query_invalidation":
      return channelFor("turns");
  }
}

/**
 * Resolve an event type string to a default global channel.
 */
function resolveChannelForType(type: FennecEvent["type"]): string {
  switch (type) {
    case "turn_created":
    case "turn_status_changed":
    case "turn_completed":
      return channelFor("turns");
    case "task_queued":
    case "task_status_changed":
      return channelFor("tasks");
    default:
      return channelFor("turns");
  }
}
