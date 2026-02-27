import { describe, it, expect, vi } from "vitest";
import { proposalRoutes, type ProposalStore } from "./proposals.js";

const PROPOSAL_1 = {
  id: "prop1",
  projectId: "p1",
  title: "Auth System",
  status: "draft",
  ideaId: "i1",
  description: "Implement user authentication",
};

function makeStore(overrides?: Partial<ProposalStore>): ProposalStore {
  return {
    list: vi.fn().mockResolvedValue([PROPOSAL_1]),
    get: vi.fn().mockResolvedValue(PROPOSAL_1),
    create: vi.fn().mockResolvedValue(PROPOSAL_1),
    update: vi.fn().mockResolvedValue({ ...PROPOSAL_1, title: "Updated" }),
    submit: vi.fn().mockResolvedValue({ ...PROPOSAL_1, status: "submitted" }),
    approve: vi.fn().mockResolvedValue({ ...PROPOSAL_1, status: "approved" }),
    reject: vi.fn().mockResolvedValue({ ...PROPOSAL_1, status: "rejected" }),
    ...overrides,
  };
}

describe("proposalRoutes", () => {
  describe("GET /api/proposals", () => {
    it("returns proposals list", async () => {
      const app = proposalRoutes(makeStore());
      const res = await app.request("/api/proposals");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].title).toBe("Auth System");
    });

    it("passes filters", async () => {
      const store = makeStore();
      const app = proposalRoutes(store);
      await app.request("/api/proposals?projectId=p1&status=draft");
      expect(store.list).toHaveBeenCalledWith({ projectId: "p1", status: "draft" });
    });
  });

  describe("GET /api/proposals/:id", () => {
    it("returns proposal by id", async () => {
      const app = proposalRoutes(makeStore());
      const res = await app.request("/api/proposals/prop1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.description).toBe("Implement user authentication");
    });

    it("returns 404 for missing proposal", async () => {
      const app = proposalRoutes(makeStore({ get: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/proposals/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/proposals", () => {
    it("creates proposal and returns 201", async () => {
      const store = makeStore();
      const app = proposalRoutes(store);
      const res = await app.request("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", title: "New proposal", ideaId: "i1" }),
      });
      expect(res.status).toBe(201);
      expect(store.create).toHaveBeenCalledWith({
        projectId: "p1",
        title: "New proposal",
        ideaId: "i1",
      });
    });

    it("returns 400 when projectId missing", async () => {
      const app = proposalRoutes(makeStore());
      const res = await app.request("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "No project" }),
      });
      expect(res.status).toBe(400);
    });

    it("returns 400 when title missing", async () => {
      const app = proposalRoutes(makeStore());
      const res = await app.request("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1" }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe("PATCH /api/proposals/:id", () => {
    it("updates proposal", async () => {
      const store = makeStore();
      const app = proposalRoutes(store);
      const res = await app.request("/api/proposals/prop1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Updated" }),
      });
      expect(res.status).toBe(200);
    });

    it("returns 404 for missing proposal", async () => {
      const app = proposalRoutes(makeStore({ update: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/proposals/missing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "x" }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/proposals/:id/submit", () => {
    it("submits proposal", async () => {
      const app = proposalRoutes(makeStore());
      const res = await app.request("/api/proposals/prop1/submit", { method: "POST" });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe("submitted");
    });

    it("returns 404 for missing proposal", async () => {
      const app = proposalRoutes(makeStore({ submit: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/proposals/missing/submit", { method: "POST" });
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/proposals/:id/approve", () => {
    it("approves proposal", async () => {
      const app = proposalRoutes(makeStore());
      const res = await app.request("/api/proposals/prop1/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewNote: "Looks good" }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe("approved");
    });

    it("approves without body", async () => {
      const app = proposalRoutes(makeStore());
      const res = await app.request("/api/proposals/prop1/approve", { method: "POST" });
      expect(res.status).toBe(200);
    });

    it("returns 404 for missing proposal", async () => {
      const app = proposalRoutes(makeStore({ approve: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/proposals/missing/approve", { method: "POST" });
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/proposals/:id/reject", () => {
    it("rejects proposal with note", async () => {
      const store = makeStore();
      const app = proposalRoutes(store);
      const res = await app.request("/api/proposals/prop1/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewNote: "Needs more detail" }),
      });
      expect(res.status).toBe(200);
      expect(store.reject).toHaveBeenCalledWith("prop1", "Needs more detail");
    });

    it("returns 400 when reviewNote missing", async () => {
      const app = proposalRoutes(makeStore());
      const res = await app.request("/api/proposals/prop1/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    });

    it("returns 404 for missing proposal", async () => {
      const app = proposalRoutes(makeStore({ reject: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/proposals/missing/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewNote: "No" }),
      });
      expect(res.status).toBe(404);
    });
  });
});
