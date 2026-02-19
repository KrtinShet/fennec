/**
 * Event bus interface definitions for the Fennec event system.
 *
 * Three implementations will be built in E39-S02:
 * - LocalEventBus: In-process EventEmitter (same Node.js process)
 * - PgEventBus: PostgreSQL LISTEN/NOTIFY (cross-process communication)
 * - CompositeEventBus: Combines both — publishes to PG + dispatches locally
 *
 * These are TYPE DEFINITIONS ONLY — no implementations.
 */

import type { FennecEvent, FennecEventType } from "./events.types";

// ─── Handler Types ──────────────────────────────────────────

/** Handler function for a specific event type. */
export type EventHandler<T extends FennecEvent = FennecEvent> = (
  event: T,
) => Promise<void>;

/** Unsubscribe function returned by subscribe methods. */
export type Unsubscribe = () => void;

// ─── Core Interface ─────────────────────────────────────────

/**
 * Base event bus interface shared by all implementations.
 */
export interface IEventBus {
  /**
   * Publish an event to all subscribers.
   *
   * For PgEventBus this issues a `NOTIFY` on the appropriate channel.
   * For LocalEventBus this dispatches to in-process handlers.
   */
  publish<T extends FennecEvent>(event: T): Promise<void>;

  /**
   * Subscribe to a specific event type.
   * Returns an unsubscribe function.
   *
   * @example
   * const unsub = bus.subscribe("turn_created", async (event) => {
   *   console.log(event.payload.turnId);
   * });
   * // later: unsub();
   */
  subscribe<K extends FennecEventType>(
    type: K,
    handler: EventHandler<Extract<FennecEvent, { type: K }>>,
  ): Unsubscribe;

  /**
   * Subscribe to all events regardless of type.
   * Returns an unsubscribe function.
   */
  subscribeAll(handler: EventHandler<FennecEvent>): Unsubscribe;
}

// ─── PG Implementation Interface ────────────────────────────

/**
 * PostgreSQL LISTEN/NOTIFY event bus for cross-process communication.
 *
 * Uses a dedicated `pg.Client` connection (not from pool) because
 * LISTEN requires a persistent connection that holds channel state.
 */
export interface PgEventBus extends IEventBus {
  /**
   * Establish dedicated PG connection and start listening on channels.
   * Must be called before publish/subscribe will work.
   */
  connect(): Promise<void>;

  /**
   * Close the dedicated PG connection and clean up all listeners.
   */
  disconnect(): Promise<void>;

  /**
   * Subscribe to a specific PG channel (e.g., "fennec:turns").
   * This issues a `LISTEN` command on the dedicated connection.
   */
  listen(channel: string): Promise<void>;

  /**
   * Unsubscribe from a specific PG channel.
   * This issues an `UNLISTEN` command on the dedicated connection.
   */
  unlisten(channel: string): Promise<void>;
}

// ─── Local Implementation Interface ─────────────────────────

/**
 * In-process event bus using Node.js EventEmitter.
 *
 * Used for dispatching events within a single Node.js process
 * (e.g., turn processor, queue processor, WebSocket broadcaster
 * all running in the same API server process).
 */
export interface LocalEventBus extends IEventBus {
  /** Remove all handlers and clean up. */
  destroy(): void;
}

// ─── Composite Implementation Interface ─────────────────────

/**
 * Composite event bus that combines PG and local dispatching.
 *
 * Used in the API server:
 * - `publish()` sends NOTIFY to PG (for cross-process) AND dispatches locally
 * - `subscribe()` registers in-process handlers
 * - `subscribeFromPg()` bridges PG notifications into in-process handlers
 *
 * This ensures that:
 * 1. Other processes (daemon) receive events via PG NOTIFY
 * 2. Same-process handlers (WebSocket broadcaster) receive events without PG round-trip
 */
export interface CompositeEventBus extends IEventBus {
  /**
   * Start the PG connection and begin bridging PG notifications
   * into the local event bus.
   */
  connect(): Promise<void>;

  /**
   * Close PG connection and clean up all handlers.
   */
  disconnect(): Promise<void>;

  /**
   * Bridge a PG channel into the local event bus.
   * Events received on this PG channel will be dispatched to local subscribers.
   */
  subscribeFromPg(channel: string): Promise<void>;
}
