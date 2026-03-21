import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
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

  // POST /api/chat/orchestrate/stream — SSE streaming version
  app.post("/api/chat/orchestrate/stream", async (c) => {
    const body = await c.req.json();
    const parsed = orchestrateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        400,
      );
    }

    const request = parsed.data;

    return streamSSE(c, async (stream) => {
      let eventId = 0;

      async function sendEvent(
        event: string,
        data: Record<string, unknown>,
      ): Promise<void> {
        await stream.writeSSE({
          event,
          data: JSON.stringify(data),
          id: String(eventId++),
        });
      }

      try {
        // Emit thinking event
        await sendEvent("thinking", {
          message: "Classifying intent...",
        });

        const intent = orchestrator.classifyIntent(request.message);

        await sendEvent("action_started", {
          intent: intent.type,
          confidence: intent.confidence,
          message: `Intent classified as "${intent.type}" (confidence: ${intent.confidence})`,
        });

        // Execute the orchestration
        await sendEvent("action_progress", {
          message: "Processing request...",
        });

        const response = await orchestrator.orchestrate(request);

        await sendEvent("action_completed", {
          message: "Request processed",
          intent: intent.type,
        });

        // Send the final response
        await sendEvent("response", {
          message: response.message,
          actions: response.actions,
          suggestions: response.suggestions,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Orchestration failed";
        await sendEvent("response", {
          message: msg,
          actions: [],
          suggestions: ["Help", "Show status"],
          error: true,
        });
      }
    });
  });

  return app;
}
