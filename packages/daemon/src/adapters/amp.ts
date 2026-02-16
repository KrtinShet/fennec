import type { IAgentAdapter, AgentSpawnOptions } from "../adapter.types.js";
import type { IDaemonRuntime } from "../runtime.types.js";
import { nanoid } from "nanoid/non-secure";

/**
 * Amp (Sourcegraph) CLI adapter.
 * Uses `amp --execute` with `--stream-json` for JSONL streaming output.
 */
export class AmpAdapter implements IAgentAdapter {
  readonly agentType = "amp" as const;

  buildCommand(options: AgentSpawnOptions): string {
    const { prompt, permissionMode, systemPrompt } = options;

    const effectivePrompt = systemPrompt
      ? `[System Instructions]\n${systemPrompt}\n\n[User Message]\n${prompt}`
      : prompt;

    const parts = [
      "amp",
      "--execute",
      "--stream-json",
      ...(permissionMode === "plan" ? [] : ["--dangerously-allow-all"]),
      JSON.stringify(effectivePrompt),
    ];
    return parts.join(" ");
  }

  /**
   * Parse Amp stream-json events. Filters out echoed user messages
   * and maps to ClaudeMessage format.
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
      case "user":
        // Filter out echoed user input from Amp
        return null;

      case "assistant":
        return {
          type: "assistant",
          message: {
            role: "assistant",
            content: [{ type: "text", text: event.content ?? "" }],
          },
          parent_tool_use_id: null,
          session_id: (event.session_id as string) ?? "",
        };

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
                tool_use_id: event.tool_id ?? "",
                content: String(event.output ?? ""),
                is_error: event.status === "error",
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

      case "result":
        return {
          type: "result",
          subtype:
            event.status === "error" ? "error_during_execution" : "success",
          // TODO: Implement cost estimation for Amp (currently not available from CLI output)
          total_cost_usd: 0,
          duration_ms: 0,
          duration_api_ms: 0,
          is_error: event.status === "error",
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
    const apiKey = process.env.AMP_API_KEY;
    if (apiKey) {
      env.AMP_API_KEY = apiKey;
    }
    return env;
  }

  getConfigDir(): string {
    const homeDir = process.env.HOME ?? "";
    return `${homeDir}/.amp/`;
  }

  getRequiredEnvVars(): string[] {
    return ["AMP_API_KEY"];
  }
}
