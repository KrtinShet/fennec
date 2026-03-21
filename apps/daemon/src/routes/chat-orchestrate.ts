import { Hono } from "hono";
import { z } from "zod";
import type { createChatOrchestrator } from "../services/chat-orchestrator.js";

const orchestrateSchema = z.object({
  message: z.string().min(1, "message is required"),
  projectId: z.string().uuid().optional(),
  history: z
    .array(
      z.object({
        role: z.string(),
        content: z.string(),
      }),
    )
    .optional(),
});

export type ChatOrchestrator = ReturnType<typeof createChatOrchestrator>;

export function chatOrchestrateRoutes(orchestrator: ChatOrchestrator): Hono {
  const app = new Hono();

  // POST /api/chat/orchestrate — send a message through the orchestrator
  app.post("/api/chat/orchestrate", async (c) => {
    const body = await c.req.json();
    const parsed = orchestrateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    try {
      const response = await orchestrator.orchestrate(parsed.data);
      return c.json(response);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Orchestration failed";
      return c.json({ error: msg }, 500);
    }
  });

  return app;
}
