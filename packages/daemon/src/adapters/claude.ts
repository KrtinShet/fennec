import fs from "node:fs";
import { nanoid } from "nanoid/non-secure";
import type { IAgentAdapter, AgentSpawnOptions } from "../adapter.types.js";
import type { IDaemonRuntime } from "../runtime.types.js";
import {
  getAnthropicApiKeyOrNull,
  maybeFixLogsForSessionId,
} from "../claude.js";

const systemPrompt = `Your name is Fennec and you are a coding agent that works for Fennec. You can use the gh cli to interact with github. You are running as part of a system that might automatically commit and push changes to the remote for you. You can use git commands to orient yourself.`;

/**
 * Claude Code CLI adapter.
 * Translates the generic adapter interface into Claude CLI invocations.
 */
export class ClaudeAdapter implements IAgentAdapter {
  readonly agentType = "claude" as const;

  buildCommand(options: AgentSpawnOptions): string {
    const { runtime, prompt, sessionId, model, mcpConfigPath, permissionMode } =
      options;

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

  parseOutput(line: string): Record<string, unknown> | null {
    try {
      return JSON.parse(line) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  getEnvVars(runtime: IDaemonRuntime): Record<string, string> {
    const env: Record<string, string> = {
      BASH_MAX_TIMEOUT_MS: (60 * 1000).toString(),
    };
    const apiKey = getAnthropicApiKeyOrNull(runtime);
    if (apiKey) {
      env.ANTHROPIC_API_KEY = apiKey;
    }
    return env;
  }

  getConfigDir(): string {
    const homeDir = process.env.HOME ?? "";
    return `${homeDir}/.claude/`;
  }

  getRequiredEnvVars(): string[] {
    return ["ANTHROPIC_API_KEY"];
  }

  onProcessKilled(runtime: IDaemonRuntime, sessionId: string | null): void {
    if (sessionId) {
      maybeFixLogsForSessionId(runtime, sessionId);
    }
  }
}
