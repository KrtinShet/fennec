import type { IIntegration, NotificationPayload } from "./base";

interface TelegramConfig {
  botToken: string;
  webhookSecret: string;
}

interface TelegramBotInfo {
  ok: boolean;
  result?: {
    id: number;
    is_bot: boolean;
    first_name: string;
    username: string;
  };
  description?: string;
}

interface TelegramResponse {
  ok: boolean;
  result?: unknown;
  description?: string;
  parameters?: {
    retry_after?: number;
  };
}

interface ParsedCommand {
  command: string;
  args: string;
}

export class TelegramIntegration implements IIntegration {
  private config: TelegramConfig | null = null;

  async configure(config: Record<string, unknown>): Promise<void> {
    const botToken = config.botToken as string | undefined;
    const webhookSecret = config.webhookSecret as string | undefined;

    if (!botToken || botToken.length < 20) {
      throw new Error("Invalid Telegram bot token (must be at least 20 chars)");
    }

    if (!webhookSecret) {
      throw new Error("webhookSecret is required");
    }

    this.config = {
      botToken,
      webhookSecret,
    };
  }

  async sendNotification(
    _payload: NotificationPayload,
  ): Promise<{ success: boolean }> {
    // No-op for now
    return { success: true };
  }

  async handleWebhook(
    _payload: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    // Thin pass-through
    return { ok: true };
  }

  async getStatus(): Promise<{ connected: boolean; error?: string }> {
    if (!this.config) {
      return { connected: false, error: "Not configured" };
    }

    try {
      const url = `https://api.telegram.org/bot${this.config.botToken}/getMe`;
      const response = await fetch(url);

      if (!response.ok) {
        return { connected: false, error: `HTTP ${response.status}` };
      }

      const data = (await response.json()) as TelegramBotInfo;

      if (!data.ok) {
        return {
          connected: false,
          error: data.description ?? "Unknown error",
        };
      }

      return { connected: true };
    } catch (error) {
      return {
        connected: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  // ─── Telegram-specific methods ────────────────────────────────────────

  async sendMessageToChat(
    chatId: string,
    text: string,
    parseMode?: "MarkdownV2" | "HTML",
  ): Promise<void> {
    if (!this.config) {
      throw new Error("Telegram integration not configured");
    }

    const messages = splitMessage(text);

    for (const msgChunk of messages) {
      await this.sendSingleMessage(chatId, msgChunk, parseMode);
    }
  }

  private async sendSingleMessage(
    chatId: string,
    text: string,
    parseMode?: "MarkdownV2" | "HTML",
  ): Promise<void> {
    if (!this.config) {
      throw new Error("Telegram integration not configured");
    }

    const url = `https://api.telegram.org/bot${this.config.botToken}/sendMessage`;
    const body = JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: parseMode,
    });

    let response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

    // Handle rate limit
    if (response.status === 429) {
      const data = (await response.json()) as TelegramResponse;
      const retryAfter = data.parameters?.retry_after ?? 1;
      await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));

      // Retry once
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
    }

    if (!response.ok) {
      const data = (await response.json()) as TelegramResponse;
      throw new Error(
        `Telegram sendMessage failed: ${data.description ?? response.status}`,
      );
    }
  }

  async registerWebhook(webhookUrl: string): Promise<void> {
    if (!this.config) {
      throw new Error("Telegram integration not configured");
    }

    const url = `https://api.telegram.org/bot${this.config.botToken}/setWebhook`;
    const body = JSON.stringify({
      url: webhookUrl,
      secret_token: this.config.webhookSecret,
      allowed_updates: ["message", "callback_query"],
    });

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

    if (!response.ok) {
      const data = (await response.json()) as TelegramResponse;
      throw new Error(
        `Telegram setWebhook failed: ${data.description ?? response.status}`,
      );
    }

    const data = (await response.json()) as TelegramResponse;
    if (!data.ok) {
      throw new Error(
        `Telegram setWebhook failed: ${data.description ?? "Unknown error"}`,
      );
    }
  }
}

// ─── Helper Functions ────────────────────────────────────────────────────

export function splitMessage(text: string, maxLen = 4096): string[] {
  if (text.length <= maxLen) return [text];

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > maxLen) {
    let splitPos = maxLen;

    // Try to split at double newline
    const doubleNewline = remaining.lastIndexOf("\n\n", maxLen);
    if (doubleNewline > maxLen / 2) {
      splitPos = doubleNewline + 2;
    } else {
      // Try single newline
      const singleNewline = remaining.lastIndexOf("\n", maxLen);
      if (singleNewline > maxLen / 2) {
        splitPos = singleNewline + 1;
      } else {
        // Try space
        const space = remaining.lastIndexOf(" ", maxLen);
        if (space > maxLen / 2) {
          splitPos = space + 1;
        }
      }
    }

    chunks.push(remaining.slice(0, splitPos));
    remaining = remaining.slice(splitPos);
  }

  if (remaining.length > 0) {
    chunks.push(remaining);
  }

  return chunks;
}

export function parseCommand(
  text: string,
  entities?: Array<{ type: string; offset: number; length: number }>,
): ParsedCommand | null {
  if (!entities || entities.length === 0) return null;

  const commandEntity = entities.find(
    (e) => e.type === "bot_command" && e.offset === 0,
  );

  if (!commandEntity) return null;

  const fullCommand = text.slice(0, commandEntity.length);
  const args = text.slice(commandEntity.length).trim();

  // Strip @botname if present
  const command = fullCommand.includes("@")
    ? fullCommand.split("@")[0]!
    : fullCommand;

  return { command, args };
}

export function markdownToTelegramV2(text: string): string {
  // Step 1: Protect code blocks (```...```) and inline code (`...`)
  const codeBlocks: string[] = [];
  const inlineCodes: string[] = [];

  let protectedText = text.replace(/```[\s\S]*?```/g, (match) => {
    codeBlocks.push(match);
    return `__CODE_BLOCK_${codeBlocks.length - 1}__`;
  });

  protectedText = protectedText.replace(/`[^`]+`/g, (match) => {
    inlineCodes.push(match);
    return `__INLINE_CODE_${inlineCodes.length - 1}__`;
  });

  // Step 2: Escape MarkdownV2 special chars: _*[]()~`>#+-=|{}.!
  const specialChars = /([_*[\]()~`>#+=|{}.!-])/g;
  let escaped = protectedText.replace(specialChars, "\\$1");

  // Step 3: Restore code blocks and inline code
  escaped = escaped.replace(/__CODE_BLOCK_(\d+)__/g, (_, idx) => {
    return codeBlocks[Number(idx)]!;
  });

  escaped = escaped.replace(/__INLINE_CODE_(\d+)__/g, (_, idx) => {
    return inlineCodes[Number(idx)]!;
  });

  return escaped;
}
