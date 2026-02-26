import { Hono } from "hono";

export interface EventRecord {
  id: number;
  type: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface EventStoreRoutes {
  createEvent(data: {
    type: string;
    payload: Record<string, unknown>;
  }): Promise<EventRecord>;
  listEvents(filter?: {
    projectId?: string;
    type?: string;
    limit?: number;
  }): Promise<EventRecord[]>;
}

export function eventApiRoutes(store: EventStoreRoutes): Hono {
  const app = new Hono();

  // List recent events with optional filters
  app.get("/api/events", async (c) => {
    const projectId = c.req.query("projectId");
    const type = c.req.query("type");
    const limitStr = c.req.query("limit");
    const limit = limitStr ? parseInt(limitStr, 10) : undefined;
    const events = await store.listEvents({ projectId, type, limit });
    return c.json(events);
  });

  // Create a new event (e.g. status reports)
  app.post("/api/events", async (c) => {
    const body = (await c.req.json()) as {
      type?: string;
      payload?: Record<string, unknown>;
    };
    if (!body.type) {
      return c.json({ error: "type is required" }, 400);
    }
    const event = await store.createEvent({
      type: body.type,
      payload: body.payload ?? {},
    });
    return c.json(event, 201);
  });

  return app;
}
