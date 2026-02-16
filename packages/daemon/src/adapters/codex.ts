import type { IAgentAdapter, AgentSpawnOptions } from "../adapter.types.js";
import type { IDaemonRuntime } from "../runtime.types.js";

/**
 * OpenAI Codex CLI adapter.
 * Uses `codex exec` with `--json` for JSONL streaming output.
 */
export class CodexAdapter implements IAgentAdapter {
  readonly agentType = "codex" as const;

  buildCommand(options: AgentSpawnOptions): string {
    const { prompt, model, permissionMode, systemPrompt } = options;

    const effectivePrompt = systemPrompt
      ? `[System Instructions]\n${systemPrompt}\n\n[User Message]\n${prompt}`
      : prompt;

    const parts = [
      "codex",
      "exec",
      "--json",
      ...(model ? ["--model", model] : []),
      ...(permissionMode === "plan"
        ? ["--sandbox", "read-only"]
        : ["--full-auto"]),
      JSON.stringify(effectivePrompt),
    ];
    return parts.join(" ");
  }

  /**
   * Parse Codex JSONL events. Codex `--json` emits events with a `type` field.
   * Map to ClaudeMessage format for the daemon pipeline.
   */
  parseOutput(line: string): Record<string, unknown> | null {
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return null;
    }

    const type = event.type as string;

    switch (type) {
      case "message": {
        const role = (event.role as string) ?? "assistant";
        return {
          type: role === "user" ? "user" : "assistant",
          message: {
            role,
            content: [{ type: "text", text: event.content ?? "" }],
          },
          parent_tool_use_id: null,
          session_id: (event.session_id as string) ?? "",
        };
      }

      case "function_call":
        return {
          type: "assistant",
          message: {
            role: "assistant",
            content: [
              {
                type: "tool_use",
                id: (event.call_id as string) ?? "",
                name: event.name ?? "unknown",
                input: event.arguments ?? {},
              },
            ],
          },
          parent_tool_use_id: null,
          session_id: (event.session_id as string) ?? "",
        };

      case "function_call_output":
        return {
          type: "user",
          message: {
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: event.call_id ?? "",
                content: String(event.output ?? ""),
                is_error: false,
              },
            ],
          },
          parent_tool_use_id: null,
          session_id: (event.session_id as string) ?? "",
        };

      case "error":
        return {
          type: "custom-error",
          session_id: null,
          duration_ms: 0,
          error_info: String(event.message ?? event.error ?? "Unknown error"),
        };

      case "completed":
        return {
          type: "result",
          subtype: "success",
          // TODO: Implement cost estimation for Codex (currently not available from CLI output)
          total_cost_usd: 0,
          duration_ms: 0,
          duration_api_ms: 0,
          is_error: false,
          num_turns: 1,
          result: (event.message as string) ?? "",
          session_id: (event.session_id as string) ?? "",
        };

      default:
        return event;
    }
  }

  getEnvVars(_runtime: IDaemonRuntime): Record<string, string> {
    const env: Record<string, string> = {};
    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey) {
      env.OPENAI_API_KEY = apiKey;
    }
    return env;
  }

  getConfigDir(): string {
    const homeDir = process.env.HOME ?? "";
    return `${homeDir}/.codex/`;
  }

  getRequiredEnvVars(): string[] {
    return ["OPENAI_API_KEY"];
  }
}
