import { describe, it, expect, vi, beforeEach } from "vitest";
import { attentionRoutes } from "./attention.js";
import { AttentionService } from "../services/attention-service.js";

describe("attentionRoutes", () => {
  let service: AttentionService;

  beforeEach(() => {
    service = new AttentionService();
  });

  describe("GET /api/attention", () => {
    it("returns empty list when no entries exist", async () => {
      const app = attentionRoutes(service);
      const res = await app.request("/api/attention");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(0);
    });

    it("returns entries sorted by priority", async () => {
      const app = attentionRoutes(service);

      await service.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Working task",
      });
      await service.updateState("s2", {
        state: "needs_input",
        taskId: "t2",
        projectId: "p1",
        title: "Blocked task",
        reason: "Needs approval",
      });
      await service.updateState("s3", {
        state: "failed",
        taskId: "t3",
        projectId: "p1",
        title: "Failed task",
      });

      const res = await app.request("/api/attention");
      expect(res.status).toBe(200);
      const body = (await res.json()) as Array<{ sessionId: string; state: string }>;
      expect(body).toHaveLength(3);
      // needs_input (priority 0) comes first
      expect(body[0]!.state).toBe("needs_input");
      // failed (priority 1) comes second
      expect(body[1]!.state).toBe("failed");
      // working (priority 3) comes last
      expect(body[2]!.state).toBe("working");
    });
  });

  describe("GET /api/attention/needs-input", () => {
    it("returns only entries needing attention", async () => {
      const app = attentionRoutes(service);

      await service.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Working",
      });
      await service.updateState("s2", {
        state: "needs_input",
        taskId: "t2",
        projectId: "p1",
        title: "Blocked",
      });
      await service.updateState("s3", {
        state: "stuck",
        taskId: "t3",
        projectId: "p1",
        title: "Stuck",
      });

      const res = await app.request("/api/attention/needs-input");
      expect(res.status).toBe(200);
      const body = (await res.json()) as Array<{ sessionId: string }>;
      expect(body).toHaveLength(2);
      const ids = body.map((e) => e.sessionId);
      expect(ids).toContain("s2");
      expect(ids).toContain("s3");
    });
  });

  describe("POST /api/attention/:sessionId", () => {
    it("updates state for a session", async () => {
      const app = attentionRoutes(service);

      const res = await app.request("/api/attention/s1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: "needs_input",
          reason: "Needs human review",
          taskId: "t1",
          projectId: "p1",
          title: "Review task",
        }),
      });

      expect(res.status).toBe(200);
      const body = (await res.json()) as { state: string; reason: string };
      expect(body.state).toBe("needs_input");
      expect(body.reason).toBe("Needs human review");
    });

    it("returns 400 for invalid state", async () => {
      const app = attentionRoutes(service);

      const res = await app.request("/api/attention/s1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: "invalid_state" }),
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 when state is missing", async () => {
      const app = attentionRoutes(service);

      const res = await app.request("/api/attention/s1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "no state" }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/attention/:sessionId/dismiss", () => {
    it("dismisses a needs_input entry back to working", async () => {
      const app = attentionRoutes(service);

      await service.updateState("s1", {
        state: "needs_input",
        taskId: "t1",
        projectId: "p1",
        title: "Blocked",
      });

      const res = await app.request("/api/attention/s1/dismiss", {
        method: "POST",
      });

      expect(res.status).toBe(200);
      const body = (await res.json()) as { state: string };
      expect(body.state).toBe("working");
    });

    it("does not change state for non-needs_input entries", async () => {
      const app = attentionRoutes(service);

      await service.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Working",
      });

      const res = await app.request("/api/attention/s1/dismiss", {
        method: "POST",
      });

      expect(res.status).toBe(200);
      const body = (await res.json()) as { state: string };
      expect(body.state).toBe("working");
    });
  });
});
