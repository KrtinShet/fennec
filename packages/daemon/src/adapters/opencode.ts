import type { IAgentAdapter, AgentSpawnOptions } from "../adapter.types.js";
import type { IDaemonRuntime } from "../runtime.types.js";
import { nanoid } from "nanoid/non-secure";

/**
 * OpenCode CLI adapter.
 * Uses non-interactive mode (pass prompt directly) with nd-JSON output.
 */
export class OpenCodeAdapter implements IAgentAdapter {
  readonly agentType = "opencode" as const;

  buildCommand(options: AgentSpawnOptions): string {
    const { prompt, model, systemPrompt } = options;

    const effectivePrompt = systemPrompt
      ? `[System Instructions]\n${systemPrompt}\n\n[User Message]\n${prompt}`
      : prompt;

    const parts = [
      "opencode",
      "-q",
      ...(model ? ["--provider", model] : []),
      JSON.stringify(effectivePrompt),
    ];
    return parts.join(" ");
  }

  /**
   * Parse OpenCode nd-JSON events and map to ClaudeMessage format.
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
      case "assistant":
      case "message":
        return {
          type: "assistant",
          message: {
            role: "assistant",
            content: [{ type: "text", text: event.content ?? "" }],
          },
          parent_tool_use_id: null,
          session_id: (event.session_id as string) ?? "",
        };

      case "tool_call":
        return {
          type: "assistant",
          message: {
            role: "assistant",
            content: [
              {
                type: "tool_use",
                id: (event.id as string) ?? nanoid(),
                name: event.name ?? "unknown",
                input: event.arguments ?? event.input ?? {},
              },
            ],
          },
          parent_tool_use_id: null,
          session_id: (event.session_id as string) ?? "",
        };

      case "tool_result":
        return {
          type: "user",
          message: {
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: event.tool_call_id ?? event.id ?? "",
                content: String(event.output ?? event.content ?? ""),
                is_error: !!event.error,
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

      case "done":
      case "result":
        return {
          type: "result",
          subtype: "success",
          // TODO: Implement cost estimation for OpenCode (currently not available from CLI output)
          total_cost_usd: 0,
          duration_ms: 0,
          duration_api_ms: 0,
          is_error: false,
          num_turns: 1,
          result: (event.content as string) ?? "",
          session_id: (event.session_id as string) ?? "",
        };

      default:
        return event;
    }
  }

  getEnvVars(_runtime: IDaemonRuntime): Record<string, string> {
    return {};
  }

  getConfigDir(): string {
    const homeDir = process.env.HOME ?? "";
    return `${homeDir}/.config/opencode/`;
  }

  getRequiredEnvVars(): string[] {
    return [];
  }
}
