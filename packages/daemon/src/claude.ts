import crypto from "node:crypto";
import fs from "node:fs";
import { execSync } from "node:child_process";
import { nanoid } from "nanoid/non-secure";
import type { IDaemonRuntime } from "./runtime.js";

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
export function maybeFixLogsForSessionId(
  runtime: IDaemonRuntime,
  sessionId: string,
): void {
  try {
    const homeDir = process.env.HOME ?? "";
    const escapedSessionId = sessionId.replace(/[^a-zA-Z0-9._-]/g, "");

    let sessionLogFile: string;
    try {
      sessionLogFile = execSync(
        `find ${homeDir}/.claude/projects -name "${escapedSessionId}.jsonl" 2>/dev/null`,
        { encoding: "utf-8" },
      ).trim();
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

const systemPrompt = `Your name is Fennec and you are a coding agent that works for Fennec. You can use the gh cli to interact with github. You are running as part of a system that might automatically commit and push changes to the remote for you. You can use git commands to orient yourself.`;

/**
 * Build the CLI command string to invoke Claude Code.
 */
export function claudeCommand({
  runtime,
  prompt,
  sessionId,
  model,
  mcpConfigPath,
  permissionMode,
}: {
  runtime: IDaemonRuntime;
  prompt: string;
  sessionId: string | null;
  model: string;
  mcpConfigPath: string | null;
  permissionMode?: "allowAll" | "plan";
}): string {
  const tmpFileName = `/tmp/fennec-prompt-${nanoid()}.txt`;
  runtime.writeFileSync(tmpFileName, prompt);

  let resumeFlag = "";
  if (sessionId) {
    resumeFlag = `--resume ${sessionId}`;
  }

  const parts = [
    "cat",
    tmpFileName,
    "|",
    "claude",
    "-p",
    "--model",
    model,
    resumeFlag,
    "--verbose",
    ...(permissionMode === "plan"
      ? [
          "--permission-mode",
          "plan",
          "--allowedTools",
          "WebSearch",
          "WebFetch",
          "Read",
          "Bash",
        ]
      : ["--dangerously-skip-permissions"]),
    "--output-format",
    "stream-json",
    ...(mcpConfigPath ? ["--mcp-config", mcpConfigPath] : []),
    "--append-system-prompt",
    `"${systemPrompt}"`,
  ];
  return parts.filter(Boolean).join(" ");
}
