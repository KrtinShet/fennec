import crypto from "node:crypto";
import fs from "node:fs";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import type { IDaemonRuntime } from "./runtime.js";

const execAsync = promisify(exec);

/**
 * Check for Anthropic API key - first from Claude CLI credentials, then env var.
 */
export function getAnthropicApiKeyOrNull(
  runtime: IDaemonRuntime,
): string | null {
  const fallbackApiKey = process.env.ANTHROPIC_API_KEY || null;
  const homeDir = process.env.HOME ?? "";
  const credPath = `${homeDir}/.claude/.credentials.json`;

  try {
    if (!fs.existsSync(credPath)) return fallbackApiKey;

    const credentials = runtime.readFileSync(credPath);
    const credentialsJSON = JSON.parse(credentials);
    if (credentialsJSON.anthropicApiKey) {
      runtime.logger.info("Using anthropicApiKey from credentials file.");
      return credentialsJSON.anthropicApiKey;
    }
    runtime.logger.info(
      "No anthropicApiKey in credentials file, falling back to env.",
    );
    return fallbackApiKey;
  } catch {
    return fallbackApiKey;
  }
}

const toolUseErrorStr =
  "The user doesn't want to proceed with this tool use. The tool use was rejected. STOP what you are doing and wait for the user to tell you how to proceed.";

/**
 * If the user interrupted a tool use, fix the session logs so Claude
 * can continue. Every tool_use needs a corresponding tool_result.
 */
export async function maybeFixLogsForSessionId(
  runtime: IDaemonRuntime,
  sessionId: string,
): Promise<void> {
  try {
    const homeDir = process.env.HOME ?? "";
    const escapedSessionId = sessionId.replace(/[^a-zA-Z0-9._-]/g, "");

    let sessionLogFile: string;
    try {
      const { stdout } = await execAsync(
        `find ${homeDir}/.claude/projects -name "${escapedSessionId}.jsonl" 2>/dev/null`,
      );
      sessionLogFile = stdout.trim();
    } catch {
      return;
    }

    if (!sessionLogFile) return;

    const sessionLog = runtime.readFileSync(sessionLogFile);
    const lines = sessionLog
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    let lastUuid: string | null = null;
    const lineByToolUseId: Record<string, unknown> = {};
    const toolUseIds = new Set<string>();
    const toolResultIds = new Set<string>();

    for (const line of lines) {
      if (line.type === "assistant") {
        for (const part of line.message.content) {
          if (part.type === "tool_use") {
            toolUseIds.add(part.id);
            lineByToolUseId[part.id] = line;
          }
        }
      }
      if (line.type === "user") {
        for (const part of line.message.content) {
          if (part.type === "tool_result") {
            toolResultIds.add(part.tool_use_id);
          }
        }
      }
      lastUuid = line.uuid;
    }

    const toFix = [...toolUseIds].filter((id) => !toolResultIds.has(id));
    if (toFix.length === 0) return;

    runtime.logger.info("Fixing tool use ids", { toolUseIdsToFix: toFix });
    for (const toolUseId of toFix) {
      const line = lineByToolUseId[toolUseId] as Record<string, unknown>;
      const uuid = crypto.randomUUID();
      const fixLine = {
        ...line,
        parentUuid: lastUuid,
        uuid,
        type: "user",
        timestamp: new Date().toISOString(),
        message: {
          role: "user",
          content: [
            {
              type: "tool_result",
              content: toolUseErrorStr,
              is_error: true,
              tool_use_id: toolUseId,
            },
          ],
        },
        toolUseResult: `Error: ${toolUseErrorStr}`,
      };
      runtime.appendFileSync(sessionLogFile, JSON.stringify(fixLine) + "\n");
      lastUuid = uuid;
    }
    runtime.logger.info("Done fixing logs for sessionId", { sessionId });
  } catch (e) {
    runtime.logger.error("Error fixing logs for sessionId", {
      sessionId,
      error: e instanceof Error ? e.message : String(e),
    });
  }
}

/**
 * Check if a session log file exists for the given sessionId.
 * Session logs are at ~/.claude/projects/<project>/sessions/<sessionId>.jsonl
 */
export async function findSessionLogFile(
  _runtime: IDaemonRuntime,
  sessionId: string,
): Promise<string | null> {
  try {
    const homeDir = process.env.HOME ?? "";
    const escapedSessionId = sessionId.replace(/[^a-zA-Z0-9._-]/g, "");

    const { stdout } = await execAsync(
      `find ${homeDir}/.claude/projects -name "${escapedSessionId}.jsonl" 2>/dev/null`,
    );
    const result = stdout.trim();

    if (!result) return null;

    // Verify the file actually exists and is readable
    if (fs.existsSync(result)) return result;
    return null;
  } catch {
    return null;
  }
}
