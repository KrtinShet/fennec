import { describe, it, expect, vi } from "vitest";
import { ideaRoutes, type IdeaStore, type ElaborationStore, type ElaborationRound } from "./ideas.js";

const IDEA_1 = {
  id: "i1",
  projectId: "p1",
  title: "Add auth",
  content: "We need user authentication",
  status: "open",
  createdAt: new Date("2025-01-01"),
};

const ROUND_1: ElaborationRound = {
  id: "r1",
  ideaId: "i1",
  depth: "standard",
  status: "active",
  createdAt: new Date("2025-01-01"),
  questions: [
    {
      id: "q1",
      roundId: "r1",
      text: "Which auth provider?",
      category: "technical_context",
      required: true,
      options: [
        { id: "opt1", label: "OAuth" },
        { id: "opt2", label: "JWT" },
      ],
      sortOrder: 0,
      answer: null,
    },
  ],
};

function makeIdeaStore(overrides?: Partial<IdeaStore>): IdeaStore {
  return {
    list: vi.fn().mockResolvedValue([IDEA_1]),
    get: vi.fn().mockResolvedValue(IDEA_1),
    create: vi.fn().mockResolvedValue(IDEA_1),
    update: vi.fn().mockResolvedValue({ ...IDEA_1, status: "elaborating" }),
    delete: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

function makeElabStore(overrides?: Partial<ElaborationStore>): ElaborationStore {
  return {
    createRound: vi.fn().mockResolvedValue(ROUND_1),
    getRound: vi.fn().mockResolvedValue(ROUND_1),
    getRoundsForIdea: vi.fn().mockResolvedValue([ROUND_1]),
    answerQuestion: vi.fn().mockResolvedValue({}),
    updateRoundStatus: vi.fn().mockResolvedValue(ROUND_1),
    ...overrides,
  };
}

describe("ideaRoutes", () => {
  describe("GET /api/ideas", () => {
    it("returns ideas list", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore());
      const res = await app.request("/api/ideas");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
    });

    it("passes filters to store", async () => {
      const store = makeIdeaStore();
      const app = ideaRoutes(store, makeElabStore());
      await app.request("/api/ideas?projectId=p1&status=open");
      expect(store.list).toHaveBeenCalledWith({ projectId: "p1", status: "open" });
    });
  });

  describe("GET /api/ideas/:id", () => {
    it("returns idea by id", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore());
      const res = await app.request("/api/ideas/i1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.title).toBe("Add auth");
    });

    it("returns 404 for missing idea", async () => {
      const app = ideaRoutes(makeIdeaStore({ get: vi.fn().mockResolvedValue(null) }), makeElabStore());
      const res = await app.request("/api/ideas/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/ideas", () => {
    it("creates idea and returns 201", async () => {
      const store = makeIdeaStore();
      const app = ideaRoutes(store, makeElabStore());
      const res = await app.request("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", title: "New idea", content: "Details" }),
      });
      expect(res.status).toBe(201);
    });

    it("returns 400 when projectId missing", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore());
      const res = await app.request("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "No project" }),
      });
      expect(res.status).toBe(400);
    });

    it("returns 400 when title missing", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore());
      const res = await app.request("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1" }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe("PATCH /api/ideas/:id", () => {
    it("updates idea", async () => {
      const store = makeIdeaStore();
      const app = ideaRoutes(store, makeElabStore());
      const res = await app.request("/api/ideas/i1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "closed" }),
      });
      expect(res.status).toBe(200);
      expect(store.update).toHaveBeenCalledWith("i1", { status: "closed" });
    });

    it("returns 404 for missing idea", async () => {
      const app = ideaRoutes(makeIdeaStore({ update: vi.fn().mockResolvedValue(null) }), makeElabStore());
      const res = await app.request("/api/ideas/missing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "closed" }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/ideas/:id", () => {
    it("deletes idea", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore());
      const res = await app.request("/api/ideas/i1", { method: "DELETE" });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
    });

    it("returns 404 for missing idea", async () => {
      const app = ideaRoutes(makeIdeaStore({ delete: vi.fn().mockResolvedValue(false) }), makeElabStore());
      const res = await app.request("/api/ideas/missing", { method: "DELETE" });
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/ideas/:id/elaborate", () => {
    it("creates elaboration round and returns 201", async () => {
      const ideaStore = makeIdeaStore();
      const elabStore = makeElabStore();
      const app = ideaRoutes(ideaStore, elabStore);
      const res = await app.request("/api/ideas/i1/elaborate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          depth: "standard",
          questions: [{ text: "Which provider?", category: "technical_context" }],
        }),
      });
      expect(res.status).toBe(201);
      expect(elabStore.createRound).toHaveBeenCalled();
      expect(ideaStore.update).toHaveBeenCalledWith("i1", { status: "elaborating" });
    });

    it("returns 404 for missing idea", async () => {
      const app = ideaRoutes(makeIdeaStore({ get: vi.fn().mockResolvedValue(null) }), makeElabStore());
      const res = await app.request("/api/ideas/missing/elaborate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ depth: "standard", questions: [{ text: "Q?", category: "scope" }] }),
      });
      expect(res.status).toBe(404);
    });

    it("returns 400 when depth or questions missing", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore());
      const res = await app.request("/api/ideas/i1/elaborate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    });
  });

  describe("GET /api/ideas/:id/elaboration", () => {
    it("returns elaboration rounds", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore());
      const res = await app.request("/api/ideas/i1/elaboration");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ideaId).toBe("i1");
      expect(body.rounds).toHaveLength(1);
    });

    it("returns 404 for missing idea", async () => {
      const app = ideaRoutes(makeIdeaStore({ get: vi.fn().mockResolvedValue(null) }), makeElabStore());
      const res = await app.request("/api/ideas/missing/elaboration");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/ideas/:id/elaboration/:roundId/answer", () => {
    it("answers elaboration questions", async () => {
      const elabStore = makeElabStore();
      const app = ideaRoutes(makeIdeaStore(), elabStore);
      const res = await app.request("/api/ideas/i1/elaboration/r1/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: [{ questionId: "q1", selectedOption: "opt1" }],
        }),
      });
      expect(res.status).toBe(200);
      expect(elabStore.answerQuestion).toHaveBeenCalledWith("q1", "opt1", null);
      expect(elabStore.updateRoundStatus).toHaveBeenCalledWith("r1", "answered");
    });

    it("returns 404 for missing idea", async () => {
      const app = ideaRoutes(makeIdeaStore({ get: vi.fn().mockResolvedValue(null) }), makeElabStore());
      const res = await app.request("/api/ideas/missing/elaboration/r1/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: [{ questionId: "q1" }] }),
      });
      expect(res.status).toBe(404);
    });

    it("returns 404 for missing round", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore({ getRound: vi.fn().mockResolvedValue(null) }));
      const res = await app.request("/api/ideas/i1/elaboration/missing/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: [{ questionId: "q1" }] }),
      });
      expect(res.status).toBe(404);
    });

    it("returns 400 when answers empty", async () => {
      const app = ideaRoutes(makeIdeaStore(), makeElabStore());
      const res = await app.request("/api/ideas/i1/elaboration/r1/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: [] }),
      });
      expect(res.status).toBe(400);
    });
  });
});
