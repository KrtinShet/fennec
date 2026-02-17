import { eq, and, desc } from "drizzle-orm";
import { threadMessage, telegramChatMapping, integration } from "@fennec/db";
import type { DB } from "../lib/db";
import { TelegramIntegration } from "./integrations/telegram";

/**
 * Delivers the latest assistant response from a thread back to Telegram.
 * Called after a turn completes (fire-and-forget).
 */
export async function deliverTelegramResponse({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<void> {
  try {
    // 1. Look up Telegram chat mapping for this thread
    const [mapping] = await db
      .select()
      .from(telegramChatMapping)
      .where(eq(telegramChatMapping.activeThreadId, threadId));

    if (!mapping) {
      // Thread not connected to Telegram, nothing to do
      return;
    }

    // 2. Get latest assistant message
    const [lastMessage] = await db
      .select()
      .from(threadMessage)
      .where(
        and(
          eq(threadMessage.threadId, threadId),
          eq(threadMessage.role, "assistant"),
        ),
      )
      .orderBy(desc(threadMessage.createdAt))
      .limit(1);

    if (!lastMessage || !lastMessage.content) {
      // No assistant message to send
      return;
    }

    // 3. Load integration config
    const [integrationRow] = await db
      .select()
      .from(integration)
      .where(eq(integration.id, mapping.integrationId));

    if (!integrationRow) {
      console.error(
        `[telegram-response] Integration ${mapping.integrationId} not found`,
      );
      return;
    }

    // 4. Create TelegramIntegration instance and configure
    const telegram = new TelegramIntegration();
    await telegram.configure(integrationRow.config as Record<string, unknown>);

    // 5. Send message — try MarkdownV2, fallback to plain text on parse error
    const chatId = mapping.telegramChatId;
    const text = lastMessage.content;

    try {
      await telegram.sendMessageToChat(chatId, text, "MarkdownV2");
    } catch (err) {
      // If MarkdownV2 parsing fails, retry as plain text
      if (
        err instanceof Error &&
        err.message.toLowerCase().includes("can't parse entities")
      ) {
        console.log(
          `[telegram-response] MarkdownV2 parse failed for thread ${threadId}, retrying as plain text`,
        );
        await telegram.sendMessageToChat(chatId, text);
      } else {
        throw err;
      }
    }

    // 6. Update integration lastUsedAt
    await db
      .update(integration)
      .set({ lastUsedAt: new Date() })
      .where(eq(integration.id, mapping.integrationId));

    console.log(
      `[telegram-response] Delivered response to chat ${chatId} for thread ${threadId}`,
    );
  } catch (err) {
    console.error("[telegram-response] Delivery error:", err);
    // Fire-and-forget — never throw to avoid breaking the calling flow
  }
}
