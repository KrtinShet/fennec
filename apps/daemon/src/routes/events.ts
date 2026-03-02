import type { EventBus, EventName, EventMap } from "@fennec/core";
import type { WSContext } from "hono/ws";
import type { Logger } from "../logger.js";

interface TrackedClient {
  ws: WSContext;
  filters: string[];
  orgId?: string;
  pingTimer: ReturnType<typeof setInterval> | null;
}

export interface EventStreamState {
  clients: Map<WSContext, TrackedClient>;
  handler: (event: EventName, data: EventMap[EventName]) => void;
  clientCount: () => number;
  shutdown: () => void;
}

function matchesFilter(event: string, filter: string): boolean {
  if (filter === "*") return true;
  if (filter.endsWith(".*")) {
    const prefix = filter.slice(0, -1);
    return event.startsWith(prefix);
  }
  return event === filter;
}

export function setupEventStreaming(
  eventBus: EventBus,
  log: Logger,
): EventStreamState {
  const clients = new Map<WSContext, TrackedClient>();

  const handler = (event: EventName, data: EventMap[EventName]) => {
    const message = JSON.stringify({ event, data, ts: Date.now() });
    // Extract orgId from event data for org-scoped filtering
    const eventOrgId = data && typeof data === "object" && "orgId" in data
      ? (data as Record<string, unknown>)["orgId"] as string | undefined
      : undefined;

    for (const [, client] of clients) {
      // Org-scoped filtering: if client has orgId, only send events from same org
      // Events without orgId are broadcast to all (system-level events)
      if (client.orgId && eventOrgId && client.orgId !== eventOrgId) {
        continue;
      }

      // If the client has filters, check if this event matches any
      if (client.filters.length > 0) {
        const matches = client.filters.some((f) => matchesFilter(event, f));
        if (!matches) continue;
      }

      try {
        client.ws.send(message);
      } catch {
        cleanupClient(client);
        clients.delete(client.ws);
      }
    }
  };

  eventBus.on("*", handler);
  log.info("Event streaming initialized");

  function cleanupClient(client: TrackedClient) {
    if (client.pingTimer) {
      clearInterval(client.pingTimer);
      client.pingTimer = null;
    }
  }

  return {
    clients,
    handler,
    clientCount: () => clients.size,
    shutdown: () => {
      for (const [, client] of clients) {
        cleanupClient(client);
      }
      clients.clear();
      eventBus.off("*", handler);
    },
  };
}

export function createClientTracker(
  state: EventStreamState,
  log: Logger,
) {
  return {
    onOpen(_evt: unknown, ws: WSContext, orgId?: string) {
      const client: TrackedClient = {
        ws,
        filters: [],
        orgId,
        pingTimer: setInterval(() => {
          try {
            ws.send(JSON.stringify({ type: "ping", ts: Date.now() }));
          } catch {
            state.clients.delete(ws);
            if (client.pingTimer) {
              clearInterval(client.pingTimer);
              client.pingTimer = null;
            }
          }
        }, 30_000),
      };
      state.clients.set(ws, client);
      log.debug({ clientCount: state.clients.size, orgId }, "WebSocket client connected");
    },

    onMessage(evt: { data: unknown }, ws: WSContext) {
      const client = state.clients.get(ws);
      if (!client) return;

      try {
        const raw = typeof evt.data === "string" ? evt.data : String(evt.data);
        const msg = JSON.parse(raw) as Record<string, unknown>;

        if (msg["type"] === "pong") {
          // Client responded to ping — connection alive
          return;
        }

        if (Array.isArray(msg["subscribe"])) {
          client.filters = (msg["subscribe"] as unknown[]).filter(
            (f): f is string => typeof f === "string",
          );
          ws.send(
            JSON.stringify({
              type: "subscribed",
              filters: client.filters,
              ts: Date.now(),
            }),
          );
          log.debug({ filters: client.filters }, "Client updated subscription filters");
        }
      } catch {
        // Ignore malformed messages
      }
    },

    onClose(_evt: unknown, ws: WSContext) {
      const client = state.clients.get(ws);
      if (client?.pingTimer) {
        clearInterval(client.pingTimer);
      }
      state.clients.delete(ws);
      log.debug({ clientCount: state.clients.size }, "WebSocket client disconnected");
    },
  };
}
