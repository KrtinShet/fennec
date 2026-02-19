import { CompositeEventBus } from "@fennec/realtime";

let _eventBus: CompositeEventBus | null = null;

export function getEventBus(): CompositeEventBus {
  if (!_eventBus) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL environment variable is not set");
    }
    _eventBus = new CompositeEventBus(url);
  }
  return _eventBus;
}

/**
 * Initialize the event bus connection.
 * Call after DB connection is established but before route registration.
 */
export async function initEventBus(): Promise<void> {
  const bus = getEventBus();
  await bus.connect();
}
