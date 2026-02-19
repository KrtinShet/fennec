import { EventEmitter } from "node:events";
import type { FennecEvent, FennecEventType } from "./events.types";
import type {
  LocalEventBus as ILocalEventBus,
  EventHandler,
  Unsubscribe,
} from "./event-bus.types";

/** All event type strings — used by subscribeAll. */
const ALL_EVENT_TYPES: FennecEventType[] = [
  "turn_created",
  "turn_status_changed",
  "turn_completed",
  "task_queued",
  "task_status_changed",
  "execution_complete",
  "sandbox_status_changed",
  "daemon_message",
  "query_invalidation",
];

/**
 * In-process event bus using Node.js EventEmitter.
 *
 * Used for dispatching events within a single Node.js process
 * (e.g., turn processor, queue processor, WebSocket broadcaster
 * all running in the same API server process).
 */
export class LocalEventBus extends EventEmitter implements ILocalEventBus {
  constructor() {
    super();
    this.setMaxListeners(100);
  }

  async publish<T extends FennecEvent>(event: T): Promise<void> {
    this.emit(event.type, event);
  }

  subscribe<K extends FennecEventType>(
    type: K,
    handler: EventHandler<Extract<FennecEvent, { type: K }>>,
  ): Unsubscribe {
    this.on(type, handler);
    return () => {
      this.off(type, handler);
    };
  }

  subscribeAll(handler: EventHandler<FennecEvent>): Unsubscribe {
    for (const type of ALL_EVENT_TYPES) {
      this.on(type, handler);
    }
    return () => {
      for (const type of ALL_EVENT_TYPES) {
        this.off(type, handler);
      }
    };
  }

  destroy(): void {
    this.removeAllListeners();
  }
}
