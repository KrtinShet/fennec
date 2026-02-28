import { Hono } from "hono";
import type { DrizzleMissionStore } from "../stores/mission-store.js";
import type { MissionEngine } from "../services/mission-engine.js";

export function createMissionRoutes(deps: {
  missionStore: DrizzleMissionStore;
  missionEngine: MissionEngine;
}): Hono {
  const { missionStore, missionEngine } = deps;
  const app = new Hono();

  // GET /api/missions — list missions
  app.get("/api/missions", async (c) => {
    try {
      const projectId = c.req.query("projectId");
      const status = c.req.query("status");
      const missions = await missionStore.list({ projectId, status });
      return c.json(missions);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to list missions";
      return c.json({ error: msg }, 500);
    }
  });

  // GET /api/missions/:id — get mission with milestones + events
  app.get("/api/missions/:id", async (c) => {
    try {
      const id = c.req.param("id");
      const details = await missionStore.getWithDetails(id);
      if (!details) {
        return c.json({ error: "Mission not found" }, 404);
      }
      return c.json(details);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to get mission";
      return c.json({ error: msg }, 500);
    }
  });

  // POST /api/missions/:id/start — start execution
  app.post("/api/missions/:id/start", async (c) => {
    try {
      const id = c.req.param("id");
      await missionEngine.startMission(id);
      const details = await missionStore.getWithDetails(id);
      return c.json(details);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to start mission";
      if (msg.includes("not found")) {
        return c.json({ error: msg }, 404);
      }
      if (msg.includes("cannot be started")) {
        return c.json({ error: msg }, 409);
      }
      return c.json({ error: msg }, 500);
    }
  });

  // POST /api/missions/:id/pause — pause execution
  app.post("/api/missions/:id/pause", async (c) => {
    try {
      const id = c.req.param("id");
      await missionEngine.pauseMission(id);
      const mission = await missionStore.get(id);
      return c.json(mission);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to pause mission";
      if (msg.includes("not found")) {
        return c.json({ error: msg }, 404);
      }
      if (msg.includes("cannot be paused")) {
        return c.json({ error: msg }, 409);
      }
      return c.json({ error: msg }, 500);
    }
  });

  // POST /api/missions/:id/resume — resume execution
  app.post("/api/missions/:id/resume", async (c) => {
    try {
      const id = c.req.param("id");
      await missionEngine.resumeMission(id);
      const details = await missionStore.getWithDetails(id);
      return c.json(details);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to resume mission";
      if (msg.includes("not found")) {
        return c.json({ error: msg }, 404);
      }
      if (msg.includes("cannot be resumed")) {
        return c.json({ error: msg }, 409);
      }
      return c.json({ error: msg }, 500);
    }
  });

  // DELETE /api/missions/:id — cancel mission
  app.delete("/api/missions/:id", async (c) => {
    try {
      const id = c.req.param("id");
      await missionEngine.cancelMission(id);
      const mission = await missionStore.get(id);
      return c.json(mission);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to cancel mission";
      if (msg.includes("not found")) {
        return c.json({ error: msg }, 404);
      }
      if (msg.includes("already in terminal")) {
        return c.json({ error: msg }, 409);
      }
      return c.json({ error: msg }, 500);
    }
  });

  // GET /api/missions/:id/milestones — list milestones
  app.get("/api/missions/:id/milestones", async (c) => {
    try {
      const id = c.req.param("id");
      const mission = await missionStore.get(id);
      if (!mission) {
        return c.json({ error: "Mission not found" }, 404);
      }
      const milestones = await missionStore.getMilestones(id);
      return c.json(milestones);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to list milestones";
      return c.json({ error: msg }, 500);
    }
  });

  // GET /api/missions/:id/context-injections — get accumulated context injections
  app.get("/api/missions/:id/context-injections", async (c) => {
    try {
      const id = c.req.param("id");
      const mission = await missionStore.get(id);
      if (!mission) {
        return c.json({ error: "Mission not found" }, 404);
      }
      const injections = missionEngine.getContextInjections(id);
      return c.json(injections);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to get context injections";
      return c.json({ error: msg }, 500);
    }
  });

  // GET /api/missions/:id/events — list events
  app.get("/api/missions/:id/events", async (c) => {
    try {
      const id = c.req.param("id");
      const mission = await missionStore.get(id);
      if (!mission) {
        return c.json({ error: "Mission not found" }, 404);
      }
      const limitParam = c.req.query("limit");
      const limit = limitParam ? parseInt(limitParam, 10) : undefined;
      const events = await missionStore.getEvents(id, limit);
      return c.json(events);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to list events";
      return c.json({ error: msg }, 500);
    }
  });

  return app;
}
