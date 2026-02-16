import { z } from "zod";
import type { FennecAPIClient } from "../api-client.js";
import type { FennecContext } from "../types.js";

export const sendMessageTool = {
  name: "fennec_send_message",
  description: "Send a message to the current or specified thread",
  inputSchema: z.object({
    content: z.string().describe("Message content"),
    threadId: z
      .string()
      .optional()
      .describe("Thread ID (defaults to current thread)"),
  }),
  handler: async (
    client: FennecAPIClient,
    ctx: FennecContext,
    input: { content: string; threadId?: string },
  ) => {
    const targetThread = input.threadId || ctx.threadId;
    if (!targetThread)
      return "Error: No thread context. Set FENNEC_THREAD_ID or provide threadId.";
    const result = await client.sendMessage(targetThread, input.content);
    return JSON.stringify(result.data, null, 2);
  },
};
