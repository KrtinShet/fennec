import { Hono } from "hono";
import type { EventBus } from "@fennec/core";
import { elaborateIdeaWithAI, synthesizeProposalWithAI } from "../services/idea-ai.js";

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

export interface ProposalCreateStore {
  create(data: { projectId: string; title: string; ideaId?: string; description?: string }): Promise<unknown>;
}

export function ideaRoutes(store: IdeaStore, elaborationStore: ElaborationStore, proposalStore?: ProposalCreateStore, eventBus?: EventBus): Hono {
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
    if (eventBus) {
      void eventBus.emit("idea.created", {
        ideaId: (idea as { id: string }).id,
        projectId: body.projectId,
        title: body.title,
      });
    }
    return c.json(idea, 201);
  });

  app.patch("/api/ideas/:id", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.json<Record<string, unknown>>();
    const original = eventBus && body.status ? await store.get(id) : null;
    const idea = await store.update(id, body);
    if (!idea) {
      return c.json({ error: "Idea not found" }, 404);
    }
    if (eventBus && body.status && original && (original as { status?: string }).status !== body.status) {
      void eventBus.emit("idea.status_changed", {
        ideaId: id,
        oldStatus: (original as { status: string }).status,
        newStatus: body.status as string,
        title: (idea as { title?: string }).title,
      });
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

  // --- AI-driven elaboration ---

  // POST /api/ideas/:id/elaborate-ai
  // Uses Claude to generate tailored questions + auto-answer them based on idea content.
  app.post("/api/ideas/:id/elaborate-ai", async (c) => {
    const ideaId = c.req.param("id");
    const idea = await store.get(ideaId) as { id: string; title: string; content?: string | null; projectId?: string } | null;
    if (!idea) {
      return c.json({ error: "Idea not found" }, 404);
    }

    try {
      const result = await elaborateIdeaWithAI(idea.title, idea.content ?? null);

      // Store as an elaboration round
      const roundQuestions = result.questions.map((q, i) => ({
        text: q.text,
        category: q.category,
        required: true,
        options: q.options,
        sortOrder: i,
      }));

      const round = await elaborationStore.createRound(ideaId, "standard", roundQuestions);

      // Auto-answer each question
      for (let i = 0; i < result.questions.length; i++) {
        const q = result.questions[i]!;
        const storedQ = round.questions[i];
        if (storedQ) {
          await elaborationStore.answerQuestion(
            storedQ.id,
            q.selectedOption,
            q.answer,
          );
        }
      }

      // Mark round as answered
      await elaborationStore.updateRoundStatus(round.id, "answered");

      // Update idea status to elaborating
      await store.update(ideaId, { status: "elaborating" });

      // Return the completed round with answers + AI summary
      const completed = await elaborationStore.getRound(round.id);
      return c.json({ round: completed, summary: result.summary }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI elaboration failed";
      return c.json({ error: msg }, 500);
    }
  });

  // POST /api/ideas/:id/synthesize
  // Uses Claude to read elaboration answers and auto-create a proposal.
  app.post("/api/ideas/:id/synthesize", async (c) => {
    const ideaId = c.req.param("id");
    const idea = await store.get(ideaId) as { id: string; title: string; content?: string | null; projectId?: string } | null;
    if (!idea) {
      return c.json({ error: "Idea not found" }, 404);
    }

    if (!proposalStore) {
      return c.json({ error: "Proposal store not available" }, 503);
    }

    const projectId = idea.projectId;
    if (!projectId) {
      return c.json({ error: "Idea has no project" }, 400);
    }

    try {
      const rounds = await elaborationStore.getRoundsForIdea(ideaId);
      if (rounds.length === 0) {
        return c.json({ error: "No elaboration rounds found — run elaborate-ai first" }, 400);
      }

      // Collect all answered questions
      const allQuestions: Array<{ text: string; answer: string | null; customText: string | null }> = [];
      for (const round of rounds) {
        for (const q of round.questions) {
          allQuestions.push({
            text: q.text,
            answer: q.answer?.selectedOption ?? null,
            customText: q.answer?.customText ?? null,
          });
        }
      }

      const synthesis = await synthesizeProposalWithAI(idea.title, idea.content ?? null, allQuestions);

      // Create the proposal
      const proposal = await proposalStore.create({
        projectId,
        title: synthesis.title,
        ideaId,
        description: synthesis.description,
      });

      // Update idea status to proposal_created
      await store.update(ideaId, { status: "proposal_created" });

      return c.json({ proposal }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI synthesis failed";
      return c.json({ error: msg }, 500);
    }
  });

  return app;
}
