import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { getDb } from "../lib/db";
import { integration, telegramChatMapping, thread, project } from "@fennec/db";
import {
  TelegramIntegration,
  parseCommand,
} from "../services/integrations/telegram";
import { handleUserMessage } from "../services/thread-status";
import { createThread } from "../services/thread";
import { getTasksByProject } from "../services/task";

const router = new Hono();

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: {
      id: number;
      type: string;
      title?: string;
      username?: string;
    };
    from?: {
      id: number;
      username?: string;
      first_name?: string;
      last_name?: string;
    };
    text?: string;
    entities?: Array<{
      type: string;
      offset: number;
      length: number;
    }>;
  };
}

router.post("/webhooks/telegram", async (c) => {
  const secretToken = c.req.header("x-telegram-bot-api-secret-token");
  if (!secretToken) {
    console.warn("[telegram-webhook] Missing secret token");
    return c.json({ error: "Unauthorized" }, 401);
  }

  let update: TelegramUpdate;
  try {
    update = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON payload" }, 400);
  }

  // Accept immediately, process async
  const db = getDb();
  processTelegramUpdate(db, update, secretToken).catch((err) => {
    console.error("[telegram-webhook] Failed to process update:", {
      updateId: update.update_id,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
  });

  return c.json({ ok: true }, 200);
});

async function processTelegramUpdate(
  db: ReturnType<typeof getDb>,
  update: TelegramUpdate,
  secretToken: string,
) {
  const message = update.message;
  if (!message?.chat?.id || !message.text) {
    return; // Not a text message, skip
  }

  const chatId = String(message.chat.id);
  const chatTitle = message.chat.title ?? message.chat.username;
  const text = message.text;
  const telegramUserId = message.from?.id;
  const telegramUsername = message.from?.username;

  // Find matching integration by secret token
  const integrations = await db
    .select()
    .from(integration)
    .where(
      and(eq(integration.type, "telegram"), eq(integration.status, "active")),
    );

  const integrationRow = integrations.find((row) => {
    const config = row.config as Record<string, unknown>;
    return config.webhookSecret === secretToken;
  });

  if (!integrationRow) {
    console.warn(
      `[telegram-webhook] No active integration found for secret token`,
    );
    return;
  }

  // Initialize TelegramIntegration instance
  const tgInstance = new TelegramIntegration();
  await tgInstance.configure(integrationRow.config as Record<string, unknown>);

  // Look up existing chat mapping
  const [mapping] = await db
    .select()
    .from(telegramChatMapping)
    .where(
      and(
        eq(telegramChatMapping.integrationId, integrationRow.id),
        eq(telegramChatMapping.telegramChatId, chatId),
      ),
    );

  // Check if message is a command
  const parsed = parseCommand(text, message.entities);

  if (parsed) {
    await handleCommand({
      db,
      tgInstance,
      chatId,
      chatTitle,
      command: parsed.command,
      args: parsed.args,
      mapping,
      integrationRow,
    });
  } else {
    await handleRegularMessage({
      db,
      tgInstance,
      chatId,
      chatTitle,
      text,
      mapping,
      integrationRow,
      telegramUserId,
      telegramUsername,
    });
  }
}

async function handleCommand({
  db,
  tgInstance,
  chatId,
  chatTitle,
  command,
  args,
  mapping,
  integrationRow,
}: {
  db: ReturnType<typeof getDb>;
  tgInstance: TelegramIntegration;
  chatId: string;
  chatTitle?: string;
  command: string;
  args: string;
  mapping?: typeof telegramChatMapping.$inferSelect;
  integrationRow: typeof integration.$inferSelect;
}) {
  switch (command) {
    case "/start": {
      if (!args) {
        await tgInstance.sendMessageToChat(
          chatId,
          "Usage: /start <projectId>\n\nLink this chat to a Fennec project to start collaborating.",
        );
        return;
      }

      const projectId = args.trim();

      // Validate project exists and belongs to the integration's workspace
      const [projectRow] = await db
        .select()
        .from(project)
        .where(
          and(
            eq(project.id, projectId),
            eq(project.workspaceId, integrationRow.workspaceId),
          ),
        );

      if (!projectRow) {
        await tgInstance.sendMessageToChat(
          chatId,
          "Project not found or doesn't belong to this workspace.",
        );
        return;
      }

      // Check if mapping already exists
      if (mapping) {
        await tgInstance.sendMessageToChat(
          chatId,
          `This chat is already linked to project: ${projectRow.name}`,
        );
        return;
      }

      // Create mapping
      await db.insert(telegramChatMapping).values({
        integrationId: integrationRow.id,
        workspaceId: integrationRow.workspaceId,
        projectId,
        telegramChatId: chatId,
        chatTitle,
      });

      await tgInstance.sendMessageToChat(
        chatId,
        `✅ Chat linked to project: ${projectRow.name}\n\nYou can now send messages to create threads or use commands like /thread, /tasks, /status, /help`,
      );
      break;
    }

    case "/thread": {
      if (!mapping) {
        await tgInstance.sendMessageToChat(
          chatId,
          "This chat is not linked to a project. Use /start <projectId> first.",
        );
        return;
      }

      const title = args.trim() || "New Thread";

      const newThread = await createThread({
        db,
        projectId: mapping.projectId,
        workspaceId: mapping.workspaceId,
        title,
      });

      // Update mapping's active thread
      await db
        .update(telegramChatMapping)
        .set({ activeThreadId: newThread.id })
        .where(eq(telegramChatMapping.id, mapping.id));

      await tgInstance.sendMessageToChat(
        chatId,
        `🧵 Created new thread: "${title}"\n\nSend messages to add to this thread.`,
      );
      break;
    }

    case "/tasks": {
      if (!mapping) {
        await tgInstance.sendMessageToChat(
          chatId,
          "This chat is not linked to a project. Use /start <projectId> first.",
        );
        return;
      }

      const tasks = await getTasksByProject({
        db,
        projectId: mapping.projectId,
      });

      if (tasks.length === 0) {
        await tgInstance.sendMessageToChat(chatId, "No tasks found.");
        return;
      }

      const statusEmoji: Record<string, string> = {
        pending: "⏸️",
        queued: "⏳",
        running: "🔄",
        completed: "✅",
        failed: "❌",
      };

      const lines = tasks
        .slice(0, 20) // Limit to 20 tasks to avoid message length issues
        .map((t) => {
          const emoji = statusEmoji[t.status] ?? "•";
          return `${emoji} ${t.title} (${t.status})`;
        });

      const message = `**Tasks**\n\n${lines.join("\n")}${tasks.length > 20 ? `\n\n... and ${tasks.length - 20} more` : ""}`;

      await tgInstance.sendMessageToChat(chatId, message);
      break;
    }

    case "/status": {
      if (!mapping) {
        await tgInstance.sendMessageToChat(
          chatId,
          "This chat is not linked to a project. Use /start <projectId> first.",
        );
        return;
      }

      const [projectRow] = await db
        .select()
        .from(project)
        .where(eq(project.id, mapping.projectId));

      let statusMsg = `**Status**\n\nProject: ${projectRow?.name ?? "Unknown"}`;

      if (mapping.activeThreadId) {
        const [threadRow] = await db
          .select()
          .from(thread)
          .where(eq(thread.id, mapping.activeThreadId));

        if (threadRow) {
          statusMsg += `\nActive Thread: ${threadRow.title ?? "Untitled"} (${threadRow.status})`;
        }
      } else {
        statusMsg += `\nNo active thread. Use /thread <title> to create one.`;
      }

      await tgInstance.sendMessageToChat(chatId, statusMsg);
      break;
    }

    case "/help": {
      const helpText = `**Available Commands**

/start <projectId> - Link this chat to a Fennec project
/thread <title> - Create a new thread
/tasks - List project tasks
/status - Show current project and thread status
/help - Show this help message

Send any message to add it to the active thread.`;

      await tgInstance.sendMessageToChat(chatId, helpText);
      break;
    }

    default:
      await tgInstance.sendMessageToChat(
        chatId,
        `Unknown command: ${command}\n\nUse /help to see available commands.`,
      );
  }
}

async function handleRegularMessage({
  db,
  tgInstance,
  chatId,
  chatTitle,
  text,
  mapping,
  integrationRow,
  telegramUserId,
  telegramUsername,
}: {
  db: ReturnType<typeof getDb>;
  tgInstance: TelegramIntegration;
  chatId: string;
  chatTitle?: string;
  text: string;
  mapping?: typeof telegramChatMapping.$inferSelect;
  integrationRow: typeof integration.$inferSelect;
  telegramUserId?: number;
  telegramUsername?: string;
}) {
  if (!mapping) {
    await tgInstance.sendMessageToChat(
      chatId,
      "This chat is not linked to a project. Use /start <projectId> first.",
    );
    return;
  }

  let threadId = mapping.activeThreadId;

  // Auto-create thread if none exists
  if (!threadId) {
    const title = text.slice(0, 80) || "Telegram Thread";
    const newThread = await createThread({
      db,
      projectId: mapping.projectId,
      workspaceId: mapping.workspaceId,
      title,
    });

    threadId = newThread.id;

    // Update mapping
    await db
      .update(telegramChatMapping)
      .set({ activeThreadId: threadId })
      .where(eq(telegramChatMapping.id, mapping.id));

    await tgInstance.sendMessageToChat(chatId, `🧵 Created thread: "${title}"`);
  }

  // Add message to thread
  try {
    await handleUserMessage({
      db,
      threadId,
      content: text,
      metadata: {
        source: "telegram",
        telegramChatId: chatId,
        telegramUserId,
        telegramUsername,
        integrationId: integrationRow.id,
      },
    });

    // Send confirmation
    await tgInstance.sendMessageToChat(chatId, "✅ Message added to thread");
  } catch (error) {
    console.error("[telegram-webhook] Failed to add message:", error);
    await tgInstance.sendMessageToChat(
      chatId,
      `❌ Failed to add message: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

export { router as telegramWebhookRoutes };
