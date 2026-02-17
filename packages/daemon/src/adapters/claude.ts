import fs from "node:fs";
import { nanoid } from "nanoid/non-secure";
import type { IAgentAdapter, AgentSpawnOptions } from "../adapter.types.js";
import type { IDaemonRuntime } from "../runtime.types.js";
import {
  getAnthropicApiKeyOrNull,
  maybeFixLogsForSessionId,
  findSessionLogFile,
} from "../claude.js";

const defaultSystemPrompt = `Your name is Fennec and you are a coding agent that works for Fennec. You can use the gh cli to interact with github. You are running as part of a system that might automatically commit and push changes to the remote for you. You can use git commands to orient yourself.`;

/**
 * Claude Code CLI adapter.
 * Translates the generic adapter interface into Claude CLI invocations.
 */
export class ClaudeAdapter implements IAgentAdapter {
  readonly agentType = "claude" as const;

  /** Track temp files per threadChatId so cleanup only removes the right files */
  private _tmpFiles = new Map<string, string[]>();

  /** Track the current threadChatId being built so buildCommand can record files */
  private _currentThreadChatId: string | null = null;

  async buildCommand(options: AgentSpawnOptions): Promise<string> {
    const {
      runtime,
      prompt,
      sessionId,
      model,
      mcpConfigPath,
      permissionMode,
      systemPrompt,
    } = options;

    const tmpPromptFile = `/tmp/fennec-prompt-${nanoid()}.txt`;
    runtime.writeFileSync(tmpPromptFile, prompt);
    this.trackTmpFile(tmpPromptFile);

    // Write system prompt to a temp file to avoid shell quoting issues
    const sysPromptContent = systemPrompt || defaultSystemPrompt;
    const tmpSysPromptFile = `/tmp/fennec-sysprompt-${nanoid()}.txt`;
    runtime.writeFileSync(tmpSysPromptFile, sysPromptContent);
    this.trackTmpFile(tmpSysPromptFile);

    let resumeFlag = "";
    if (sessionId) {
      const logFile = await findSessionLogFile(runtime, sessionId);
      if (logFile) {
        runtime.logger.info("Session log found, using --resume", { sessionId });
        resumeFlag = `--resume ${sessionId}`;
      } else {
        runtime.logger.warn(
          "Session log not found, falling back to --continue",
          { sessionId },
        );
        resumeFlag = `--continue`;
      }
    }

    const parts = [
      "cat",
      tmpPromptFile,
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
      `"$(cat ${tmpSysPromptFile})"`,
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
      BASH_MAX_TIMEOUT_MS: (
        parseInt(process.env.FENNEC_BASH_TIMEOUT ?? "60000", 10) || 60000
      ).toString(),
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

  /** Set the current threadChatId context for temp file tracking. */
  setCurrentThreadChatId(threadChatId: string): void {
    this._currentThreadChatId = threadChatId;
  }

  private trackTmpFile(filePath: string): void {
    const key = this._currentThreadChatId ?? "__default__";
    let files = this._tmpFiles.get(key);
    if (!files) {
      files = [];
      this._tmpFiles.set(key, files);
    }
    files.push(filePath);
  }

  async onProcessKilled(
    runtime: IDaemonRuntime,
    sessionId: string | null,
  ): Promise<void> {
    // Clean up temp files for the specific session/invocation
    // If sessionId is provided, try to find files by threadChatId;
    // otherwise clean up all tracked files.
    const keysToClean = sessionId
      ? [sessionId, "__default__"]
      : Array.from(this._tmpFiles.keys());

    for (const key of keysToClean) {
      const files = this._tmpFiles.get(key);
      if (files) {
        for (const f of files) {
          try {
            fs.unlinkSync(f);
          } catch {
            // File may already be gone — ignore
          }
        }
        this._tmpFiles.delete(key);
      }
    }

    if (sessionId) {
      await maybeFixLogsForSessionId(runtime, sessionId);
    }
  }
}
