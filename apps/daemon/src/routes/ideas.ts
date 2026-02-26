import { Hono } from "hono";

export interface ElaborationQuestion {
  id: string;
  roundId: string;
  text: string;
  category: string;
  required: boolean;
  options: Array<{ id: string; label: string; description?: string }> | null;
  sortOrder: number;
  answer: {
    id: string;
    questionId: string;
    selectedOption: string | null;
    customText: string | null;
    answeredAt: Date;
  } | null;
}

export interface ElaborationRound {
  id: string;
  ideaId: string;
  depth: string;
  status: string;
  createdAt: Date;
  questions: ElaborationQuestion[];
}

export interface IdeaStore {
  list(filter?: { projectId?: string; status?: string }): Promise<unknown[]>;
  get(id: string): Promise<unknown | null>;
  create(data: { projectId: string; title: string; content?: string }): Promise<unknown>;
  update(id: string, data: Record<string, unknown>): Promise<unknown | null>;
  delete(id: string): Promise<boolean>;
}

export interface ElaborationStore {
  createRound(
    ideaId: string,
    depth: "minimal" | "standard" | "comprehensive",
    questions: Array<{ text: string; category: string; required?: boolean; options?: unknown; sortOrder?: number }>,
  ): Promise<ElaborationRound>;
  getRound(roundId: string): Promise<ElaborationRound | null>;
  getRoundsForIdea(ideaId: string): Promise<ElaborationRound[]>;
  answerQuestion(questionId: string, selectedOption: string | null, customText: string | null): Promise<unknown>;
  updateRoundStatus(roundId: string, status: "active" | "answered" | "validated" | "resolved"): Promise<unknown | null>;
}

export function ideaRoutes(store: IdeaStore, elaborationStore: ElaborationStore): Hono {
  const app = new Hono();

  app.get("/api/ideas", async (c) => {
    const projectId = c.req.query("projectId");
    const status = c.req.query("status");
    const ideas = await store.list({ projectId, status });
    return c.json(ideas);
  });

  app.get("/api/ideas/:id", async (c) => {
    const idea = await store.get(c.req.param("id"));
    if (!idea) {
      return c.json({ error: "Idea not found" }, 404);
    }
    return c.json(idea);
  });

  app.post("/api/ideas", async (c) => {
    const body = await c.req.json<{ projectId: string; title: string; content?: string }>();
    if (!body.projectId) {
      return c.json({ error: "projectId is required" }, 400);
    }
    if (!body.title) {
      return c.json({ error: "title is required" }, 400);
    }
    const idea = await store.create(body);
    return c.json(idea, 201);
  });

  app.patch("/api/ideas/:id", async (c) => {
    const body = await c.req.json<Record<string, unknown>>();
    const idea = await store.update(c.req.param("id"), body);
    if (!idea) {
      return c.json({ error: "Idea not found" }, 404);
    }
    return c.json(idea);
  });

  app.delete("/api/ideas/:id", async (c) => {
    const deleted = await store.delete(c.req.param("id"));
    if (!deleted) {
      return c.json({ error: "Idea not found" }, 404);
    }
    return c.json({ ok: true });
  });

  // --- Elaboration endpoints ---

  app.post("/api/ideas/:id/elaborate", async (c) => {
    const ideaId = c.req.param("id");
    const idea = await store.get(ideaId);
    if (!idea) {
      return c.json({ error: "Idea not found" }, 404);
    }

    const body = await c.req.json<{
      depth: "minimal" | "standard" | "comprehensive";
      questions: Array<{ text: string; category: string; required?: boolean; options?: unknown; sortOrder?: number }>;
    }>();

    if (!body.depth || !body.questions || body.questions.length === 0) {
      return c.json({ error: "depth and questions[] are required" }, 400);
    }

    const round = await elaborationStore.createRound(ideaId, body.depth, body.questions);

    // Update idea status to elaborating
    await store.update(ideaId, { status: "elaborating" });

    return c.json(round, 201);
  });

  app.get("/api/ideas/:id/elaboration", async (c) => {
    const ideaId = c.req.param("id");
    const idea = await store.get(ideaId);
    if (!idea) {
      return c.json({ error: "Idea not found" }, 404);
    }

    const rounds = await elaborationStore.getRoundsForIdea(ideaId);
    return c.json({ ideaId, rounds });
  });

  app.post("/api/ideas/:id/elaboration/:roundId/answer", async (c) => {
    const ideaId = c.req.param("id");
    const roundId = c.req.param("roundId");

    const idea = await store.get(ideaId);
    if (!idea) {
      return c.json({ error: "Idea not found" }, 404);
    }

    const round = await elaborationStore.getRound(roundId);
    if (!round || round.ideaId !== ideaId) {
      return c.json({ error: "Elaboration round not found" }, 404);
    }

    const body = await c.req.json<{
      answers: Array<{ questionId: string; selectedOption?: string | null; customText?: string | null }>;
    }>();

    if (!body.answers || body.answers.length === 0) {
      return c.json({ error: "answers[] is required" }, 400);
    }

    for (const ans of body.answers) {
      await elaborationStore.answerQuestion(
        ans.questionId,
        ans.selectedOption ?? null,
        ans.customText ?? null,
      );
    }

    await elaborationStore.updateRoundStatus(roundId, "answered");

    const updated = await elaborationStore.getRound(roundId);
    return c.json(updated);
  });

  return app;
}
