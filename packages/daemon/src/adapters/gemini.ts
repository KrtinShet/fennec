import { nanoid } from "nanoid/non-secure";
import type { IAgentAdapter, AgentSpawnOptions } from "../adapter.types.js";
import type { IDaemonRuntime } from "../runtime.types.js";

/**
 * Gemini CLI adapter.
 * Translates between the daemon's generic interface and the Gemini CLI
 * (`gemini` command with `--output-format stream-json`).
 *
 * Gemini stream-json events are mapped to the ClaudeMessage format that the
 * daemon's message buffer and API delivery pipeline expect.
 */
export class GeminiAdapter implements IAgentAdapter {
  readonly agentType = "gemini" as const;

  buildCommand(options: AgentSpawnOptions): string {
    const { runtime, prompt, sessionId, model, permissionMode, systemPrompt } =
      options;

    const effectivePrompt = systemPrompt
      ? `[System Instructions]\n${systemPrompt}\n\n[User Message]\n${prompt}`
      : prompt;

    const tmpFileName = `/tmp/fennec-prompt-${nanoid()}.txt`;
    runtime.writeFileSync(tmpFileName, effectivePrompt);

    const parts = [
      "cat",
      tmpFileName,
      "|",
      "gemini",
      "-p",
      "--model",
      model || "auto",
      ...(sessionId ? ["--resume", sessionId] : []),
      ...(permissionMode === "plan"
        ? ["--approval-mode", "default"]
        : ["--approval-mode", "yolo"]),
      "--output-format",
      "stream-json",
    ];
    return parts.filter(Boolean).join(" ");
  }

  /**
   * Parse a single Gemini stream-json line and map it to the ClaudeMessage
   * format expected by the daemon's message buffer.
   *
   * Gemini event types → ClaudeMessage mapping:
   * - init       → system/init
   * - message    → assistant or user
   * - tool_use   → assistant with tool_use content
   * - tool_result→ user with tool_result content
   * - error      → custom-error
   * - result     → result
   */
  parseOutput(line: string): Record<string, unknown> | null {
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return null;
    }

    const sessionId = (event.session_id as string) ?? "";
    const type = event.type as string;

    switch (type) {
      case "init":
        return {
          type: "system",
          subtype: "init",
          session_id: sessionId,
          tools: [],
          mcp_servers: [],
        };

      case "message": {
        const role = (event.role as string) ?? "assistant";
        return {
          type: role === "user" ? "user" : "assistant",
          message: {
            role,
            content: [{ type: "text", text: event.content ?? "" }],
          },
          parent_tool_use_id: null,
          session_id: sessionId,
        };
      }

      case "tool_use":
        return {
          type: "assistant",
          message: {
            role: "assistant",
            content: [
              {
                type: "tool_use",
                id: (event.tool_id as string) ?? nanoid(),
                name: event.tool_name ?? "unknown",
                input: event.parameters ?? {},
              },
            ],
          },
          parent_tool_use_id: null,
          session_id: sessionId,
        };

      case "tool_result":
        return {
          type: "user",
          message: {
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: event.tool_id ?? "",
                content: String(event.output ?? ""),
                is_error: event.status === "error",
              },
            ],
          },
          parent_tool_use_id: null,
          session_id: sessionId,
        };

      case "error":
        return {
          type: "custom-error",
          session_id: null,
          duration_ms: 0,
          error_info: String(event.message ?? event.error ?? "Unknown error"),
        };

      case "result": {
        const stats = (event.stats as Record<string, unknown>) ?? {};
        return {
          type: "result",
          subtype:
            event.status === "error" ? "error_during_execution" : "success",
          // TODO: Implement cost estimation for Gemini (currently not available from CLI output)
          total_cost_usd: 0,
          duration_ms: (stats.duration_ms as number) ?? 0,
          duration_api_ms: (stats.duration_ms as number) ?? 0,
          is_error: event.status === "error",
          num_turns: (stats.tool_calls as number) ?? 1,
          result: (event.message as string) ?? "",
          session_id: sessionId,
        };
      }

      default:
        // Pass through unknown events as-is
        return event;
    }
  }

  getEnvVars(_runtime: IDaemonRuntime): Record<string, string> {
    const env: Record<string, string> = {};
    const apiKey = process.env.GOOGLE_API_KEY;
    if (apiKey) {
      env.GOOGLE_API_KEY = apiKey;
    }
    const baseUrl = process.env.GOOGLE_GEMINI_BASE_URL;
    if (baseUrl) {
      env.GOOGLE_GEMINI_BASE_URL = baseUrl;
    }
    return env;
  }

  getConfigDir(): string {
    const homeDir = process.env.HOME ?? "";
    return `${homeDir}/.gemini/`;
  }

  getRequiredEnvVars(): string[] {
    return ["GOOGLE_API_KEY"];
  }
}
