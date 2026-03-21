import { describe, it, expect, beforeEach } from "vitest";
import { timelineRoutes } from "./timeline.js";
import { TimelineService } from "../services/timeline-service.js";

describe("timelineRoutes", () => {
  let service: TimelineService;

  beforeEach(() => {
    service = new TimelineService();
  });

  describe("GET /api/timeline/:sessionId", () => {
    it("returns empty list for unknown session", async () => {
      const app = timelineRoutes(service);
      const res = await app.request("/api/timeline/unknown");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(0);
    });

    it("returns events for a session", async () => {
      const app = timelineRoutes(service);

      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "session_start",
      });
      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_start",
        toolName: "Read",
        toolInput: "/src/index.ts",
        status: "pending",
      });
      // Different session — should not appear
      await service.recordEvent({
        sessionId: "s2",
        taskId: "t2",
        projectId: "p1",
        kind: "tool_start",
        toolName: "Write",
      });

      const res = await app.request("/api/timeline/s1");
      expect(res.status).toBe(200);
      const body = (await res.json()) as Array<{ sessionId: string; kind: string }>;
      expect(body).toHaveLength(2);
      expect(body[0]!.kind).toBe("session_start");
      expect(body[1]!.kind).toBe("tool_start");
    });

    it("respects limit and offset", async () => {
      const app = timelineRoutes(service);

      for (let i = 0; i < 5; i++) {
        await service.recordEvent({
          sessionId: "s1",
          taskId: "t1",
          projectId: "p1",
          kind: "thinking",
          metadata: { index: i },
        });
      }

      const res = await app.request("/api/timeline/s1?limit=2&offset=1");
      expect(res.status).toBe(200);
      const body = (await res.json()) as Array<{ metadata: { index: number } }>;
      expect(body).toHaveLength(2);
      expect(body[0]!.metadata.index).toBe(1);
      expect(body[1]!.metadata.index).toBe(2);
    });
  });

  describe("GET /api/timeline/:sessionId/stats", () => {
    it("returns zero stats for unknown session", async () => {
      const app = timelineRoutes(service);
      const res = await app.request("/api/timeline/unknown/stats");
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        totalTools: number;
        avgDuration: number;
        errorRate: number;
      };
      expect(body.totalTools).toBe(0);
      expect(body.avgDuration).toBe(0);
      expect(body.errorRate).toBe(0);
    });

    it("returns computed stats", async () => {
      const app = timelineRoutes(service);

      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_end",
        toolName: "Read",
        status: "success",
        durationMs: 100,
      });
      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_end",
        toolName: "Write",
        status: "success",
        durationMs: 200,
      });
      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_end",
        toolName: "Bash",
        status: "failure",
        durationMs: 300,
      });

      const res = await app.request("/api/timeline/s1/stats");
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        totalTools: number;
        avgDuration: number;
        errorRate: number;
      };
      expect(body.totalTools).toBe(3);
      expect(body.avgDuration).toBe(200);
      expect(body.errorRate).toBeCloseTo(1 / 3);
    });
  });

  describe("GET /api/timeline/project/:projectId", () => {
    it("returns project-wide timeline", async () => {
      const app = timelineRoutes(service);

      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "session_start",
      });
      await service.recordEvent({
        sessionId: "s2",
        taskId: "t2",
        projectId: "p1",
        kind: "tool_start",
        toolName: "Grep",
      });
      // Different project
      await service.recordEvent({
        sessionId: "s3",
        taskId: "t3",
        projectId: "p2",
        kind: "session_start",
      });

      const res = await app.request("/api/timeline/project/p1");
      expect(res.status).toBe(200);
      const body = (await res.json()) as Array<{ projectId: string }>;
      expect(body).toHaveLength(2);
      expect(body.every((e) => e.projectId === "p1")).toBe(true);
    });
  });

  describe("POST /api/timeline", () => {
    it("records a new event", async () => {
      const app = timelineRoutes(service);

      const res = await app.request("/api/timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "s1",
          taskId: "t1",
          projectId: "p1",
          kind: "command_run",
          toolName: "Bash",
          toolInput: "pnpm build",
          status: "success",
          durationMs: 5000,
        }),
      });

      expect(res.status).toBe(201);
      const body = (await res.json()) as {
        id: string;
        kind: string;
        toolName: string;
      };
      expect(body.id).toBeDefined();
      expect(body.kind).toBe("command_run");
      expect(body.toolName).toBe("Bash");
    });

    it("returns 400 for missing sessionId", async () => {
      const app = timelineRoutes(service);

      const res = await app.request("/api/timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: "t1",
          projectId: "p1",
          kind: "tool_start",
        }),
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 for missing taskId", async () => {
      const app = timelineRoutes(service);

      const res = await app.request("/api/timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "s1",
          projectId: "p1",
          kind: "tool_start",
        }),
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 for missing projectId", async () => {
      const app = timelineRoutes(service);

      const res = await app.request("/api/timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "s1",
          taskId: "t1",
          kind: "tool_start",
        }),
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 for invalid kind", async () => {
      const app = timelineRoutes(service);

      const res = await app.request("/api/timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "s1",
          taskId: "t1",
          projectId: "p1",
          kind: "invalid_kind",
        }),
      });

      expect(res.status).toBe(400);
    });
  });
});
