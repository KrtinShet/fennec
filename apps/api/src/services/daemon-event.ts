import { eq, sql } from "drizzle-orm";
import { thread, threadMessage } from "@fennec/db";
import type { DB } from "../lib/db";
import type { DaemonEventAPIBody } from "@fennec/daemon/shared";
import { toThreadMessageInsert } from "./daemon-event.utils";

/**
 * Process a batch of daemon event messages:
 * 1. Insert messages into thread_message table
 * 2. Update thread status based on terminal events
 * 3. Capture session_id from result events
 */
export async function handleDaemonEvent({
  db,
  body,
}: {
  db: DB;
  body: DaemonEventAPIBody;
}): Promise<{ success: boolean; insertedCount: number }> {
  const { messages, threadId, threadChatId } = body;

  // Parse messages into DB inserts
  const inserts = messages
    .map((msg) => toThreadMessageInsert(threadId, msg))
    .filter(
      (
        v,
      ): v is {
        threadId: string;
        role: "user" | "assistant" | "system";
        content: string;
        metadata: Record<string, unknown>;
      } => v !== null,
    );

  // Extract session_id and terminal state from messages
  let sessionId: string | null = null;
  let isTerminal = false;
  let isError = false;

  for (const message of messages) {
    // Capture session_id from assistant/user messages (these are persisted by Claude)
    if (
      !sessionId &&
      (message.type === "assistant" || message.type === "user")
    ) {
      if (message.session_id) {
        sessionId = message.session_id;
      }
    }

    // Detect terminal events
    if (
      message.type === "result" ||
      message.type === "custom-stop" ||
      message.type === "custom-error"
    ) {
      isTerminal = true;
    }
    if (message.type === "custom-error") {
      isError = true;
    }
    if (message.type === "result" && message.is_error) {
      isError = true;
    }
  }

  // Batch insert messages
  if (inserts.length > 0) {
    await db.insert(threadMessage).values(inserts);
  }

  // Update thread: increment message count, update preview, set status
  const lastInsert = inserts[inserts.length - 1];
  const threadUpdates: Record<string, unknown> = {};

  if (inserts.length > 0 && lastInsert) {
    threadUpdates.messageCount = sql`${thread.messageCount} + ${inserts.length}`;
    threadUpdates.lastMessagePreview = lastInsert.content.slice(0, 200);
  }

  // On terminal events, thread becomes "active" (awaiting user input)
  // The thread stays "active" since we only have active/archived status
  if (isTerminal) {
    threadUpdates.status = "active";
  }

  if (Object.keys(threadUpdates).length > 0) {
    await db.update(thread).set(threadUpdates).where(eq(thread.id, threadId));
  }

  return { success: true, insertedCount: inserts.length };
}
