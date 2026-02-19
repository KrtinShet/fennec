import type { FennecEvent, FennecEventType } from "./events.types";
import type {
  CompositeEventBus as ICompositeEventBus,
  EventHandler,
  Unsubscribe,
} from "./event-bus.types";
import { PgNotifyService } from "./pg-notify";
import { LocalEventBus } from "./local-event-bus";

/**
 * Composite event bus that combines PG and local dispatching.
 *
 * Used in the API server:
 * - `publish()` sends NOTIFY to PG (for cross-process) AND dispatches locally
 * - `subscribe()` registers in-process handlers via LocalEventBus
 * - `subscribeFromPg()` bridges PG notifications into local event bus
 */
export class CompositeEventBus implements ICompositeEventBus {
  readonly pg: PgNotifyService;
  readonly local: LocalEventBus;

  constructor(connectionString: string) {
    this.pg = new PgNotifyService(connectionString);
    this.local = new LocalEventBus();
  }

  async connect(): Promise<void> {
    await this.pg.connect();
  }

  async disconnect(): Promise<void> {
    await this.pg.disconnect();
    this.local.destroy();
  }

  async publish<T extends FennecEvent>(event: T): Promise<void> {
    await Promise.all([
      this.pg.publish(event).catch((err) => {
        console.error("[event-bus] PG publish error:", err);
      }),
      this.local.publish(event),
    ]);
  }

  subscribe<K extends FennecEventType>(
    type: K,
    handler: EventHandler<Extract<FennecEvent, { type: K }>>,
  ): Unsubscribe {
    return this.local.subscribe(type, handler);
  }

  subscribeAll(handler: EventHandler<FennecEvent>): Unsubscribe {
    return this.local.subscribeAll(handler);
  }

  async subscribeFromPg(channel: string): Promise<void> {
    // Bridge: when a PG notification arrives on this channel,
    // dispatch it through the local event bus.
    this.pg.subscribeToChannel(channel, async (event) => {
      await this.local.publish(event);
    });
  }
}
