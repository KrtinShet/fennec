/**
 * LLM-Powered Intent Classifier — replaces regex-based classification with
 * an LLM that understands natural language context.
 *
 * Uses Claude (via the Anthropic API) to classify user messages into structured
 * intents. Falls back to the regex classifier when the API key isn't available
 * or the call fails.
 */

import type { ClassifiedIntent, IntentType } from "./chat-orchestrator.js";

// ── Config ──────────────────────────────────────────────

export interface LLMIntentClassifierConfig {
  model?: string; // default: 'claude-sonnet-4-6'
  apiKey?: string; // ANTHROPIC_API_KEY
  fallbackToRegex?: boolean; // default: true
}

// ── Context for classification ──────────────────────────

export interface ClassificationContext {
  projectNames?: string[];
  recentTaskTitles?: string[];
  activeAgentCount?: number;
  conversationHistory?: Array<{ role: string; content: string }>;
}

// ── LLM response schema ────────────────────────────────

interface LLMClassificationResponse {
  intent: IntentType;
  confidence: number;
  entities?: {
    projectName?: string;
    taskDescription?: string;
    agentType?: string;
    filePatterns?: string[];
    autonomyAction?: string;
  };
  clarificationNeeded?: boolean;
  clarificationMessage?: string;
}

// ── Valid intent types ──────────────────────────────────

const VALID_INTENTS: Set<string> = new Set<string>([
  "status_query",
  "project_query",
  "task_query",
  "agent_query",
  "execute_intent",
  "create_task",
  "approve_action",
  "reject_action",
  "help_request",
  "project_management",
  "autonomy_config",
  "general_question",
]);

// ── Factory ─────────────────────────────────────────────

export function createLLMIntentClassifier(config: LLMIntentClassifierConfig) {
  const model = config.model ?? "claude-sonnet-4-6";
  const apiKey = config.apiKey ?? process.env["ANTHROPIC_API_KEY"];
  const fallbackToRegex = config.fallbackToRegex ?? true;

  /**
   * Build the system prompt for intent classification.
   */
  function buildSystemPrompt(context?: ClassificationContext): string {
    const parts: string[] = [];

    parts.push(
      `You are an intent classifier for a developer tools platform called Fennec.`,
    );
    parts.push(
      `Your job is to classify user messages into one of the following intent types:`,
    );
    parts.push("");
    parts.push("- status_query: User wants an overview/status/summary");
    parts.push("- project_query: User wants to list or view projects");
    parts.push("- task_query: User wants to list, view, or query tasks");
    parts.push(
      "- agent_query: User wants to see running agents or agent status",
    );
    parts.push(
      "- execute_intent: User wants to build, implement, fix, or do something",
    );
    parts.push("- create_task: User wants to create a new task");
    parts.push(
      "- approve_action: User is confirming/approving a pending action (yes, go ahead, etc.)",
    );
    parts.push(
      "- reject_action: User is rejecting/cancelling a pending action (no, cancel, etc.)",
    );
    parts.push("- help_request: User wants help or to know capabilities");
    parts.push(
      "- project_management: User wants to create/delete/configure a project",
    );
    parts.push(
      '- autonomy_config: User wants to configure auto-approval rules (e.g. "auto-approve test changes", "require approval for auth changes", "show auto-approve settings")',
    );
    parts.push(
      "- general_question: Anything that doesn't fit the above categories",
    );

    if (context?.projectNames?.length) {
      parts.push("");
      parts.push(
        `Available projects: ${context.projectNames.join(", ")}`,
      );
    }

    if (context?.recentTaskTitles?.length) {
      parts.push("");
      parts.push(
        `Recent tasks: ${context.recentTaskTitles.slice(0, 5).join(", ")}`,
      );
    }

    if (context?.activeAgentCount !== undefined) {
      parts.push("");
      parts.push(
        `Currently ${context.activeAgentCount} agent(s) are running.`,
      );
    }

    parts.push("");
    parts.push("Respond with a JSON object containing:");
    parts.push('- "intent": one of the intent types listed above');
    parts.push('- "confidence": a number between 0 and 1');
    parts.push(
      '- "entities": an object with extracted entities (projectName, taskDescription, agentType, filePatterns, autonomyAction)',
    );
    parts.push(
      '- "clarificationNeeded": boolean, true if the request is ambiguous',
    );
    parts.push(
      '- "clarificationMessage": string, a question to ask the user for clarification (only if clarificationNeeded is true)',
    );
    parts.push("");
    parts.push("Respond ONLY with valid JSON. No markdown, no explanation.");

    return parts.join("\n");
  }

  /**
   * Build conversation messages for the API call.
   */
  function buildMessages(
    message: string,
    context?: ClassificationContext,
  ): Array<{ role: "user" | "assistant"; content: string }> {
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [];

    // Add conversation history for context
    if (context?.conversationHistory?.length) {
      for (const msg of context.conversationHistory.slice(-5)) {
        const role =
          msg.role === "assistant" ? ("assistant" as const) : ("user" as const);
        messages.push({ role, content: msg.content });
      }
    }

    messages.push({ role: "user", content: message });

    return messages;
  }

  /**
   * Parse the LLM response into a ClassifiedIntent.
   */
  function parseResponse(
    raw: string,
    originalMessage: string,
  ): ClassifiedIntent | null {
    let text = raw.trim();

    // Try to extract JSON from markdown code blocks
    const jsonMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (jsonMatch?.[1]) {
      text = jsonMatch[1];
    }

    // Try to extract a JSON object if text has surrounding content
    if (!text.startsWith("{")) {
      const objMatch = /(\{[\s\S]*\})/.exec(text);
      if (objMatch?.[1]) {
        text = objMatch[1];
      }
    }

    let obj: LLMClassificationResponse;
    try {
      obj = JSON.parse(text) as LLMClassificationResponse;
    } catch {
      return null;
    }

    // Validate the intent type
    if (!obj.intent || !VALID_INTENTS.has(obj.intent)) {
      return null;
    }

    const confidence =
      typeof obj.confidence === "number"
        ? Math.max(0, Math.min(1, obj.confidence))
        : 0.7;

    return {
      type: obj.intent,
      confidence,
      raw: originalMessage,
      entities: obj.entities,
      clarificationNeeded: obj.clarificationNeeded,
      clarificationMessage: obj.clarificationMessage,
    };
  }

  /**
   * Call the Anthropic API to classify the message.
   */
  async function callAPI(
    message: string,
    context?: ClassificationContext,
  ): Promise<string> {
    if (!apiKey) {
      throw new Error("No ANTHROPIC_API_KEY available");
    }

    const systemPrompt = buildSystemPrompt(context);
    const messages = buildMessages(message, context);

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 512,
        system: systemPrompt,
        messages,
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status}`);
    }

    const body = (await response.json()) as {
      content: Array<{ type: string; text?: string }>;
    };
    const textBlock = body.content.find((b) => b.type === "text");
    return textBlock?.text ?? "";
  }

  /**
   * Classify a user message using the LLM.
   *
   * Falls back to returning null if the API call fails and fallbackToRegex
   * is enabled — the caller should then use the regex classifier.
   */
  async function classify(
    message: string,
    context?: ClassificationContext,
  ): Promise<ClassifiedIntent | null> {
    if (!apiKey && fallbackToRegex) {
      return null; // Signal caller to use regex fallback
    }

    try {
      const raw = await callAPI(message, context);
      const result = parseResponse(raw, message);

      if (!result && fallbackToRegex) {
        return null; // Signal caller to use regex fallback
      }

      return result;
    } catch {
      if (fallbackToRegex) {
        return null; // Signal caller to use regex fallback
      }
      // If fallback is disabled, return a low-confidence general_question
      return {
        type: "general_question",
        confidence: 0.1,
        raw: message,
      };
    }
  }

  return {
    classify,
    // Exposed for testing
    _buildSystemPrompt: buildSystemPrompt,
    _parseResponse: parseResponse,
  };
}

export type LLMIntentClassifier = ReturnType<typeof createLLMIntentClassifier>;
