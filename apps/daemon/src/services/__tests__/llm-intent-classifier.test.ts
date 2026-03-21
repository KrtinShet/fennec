import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createLLMIntentClassifier,
  type LLMIntentClassifierConfig,
} from "../llm-intent-classifier.js";

// ── Mock fetch ───────────────────────────────────────────

const originalFetch = globalThis.fetch;

function mockFetchResponse(text: string, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => ({
      content: [{ type: "text", text }],
    }),
  } as unknown as Response);
}

// ── Tests ────────────────────────────────────────────────

describe("LLMIntentClassifier", () => {
  beforeEach(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  describe("classify", () => {
    it("returns null when no API key and fallback is enabled", async () => {
      const classifier = createLLMIntentClassifier({
        fallbackToRegex: true,
      });

      const result = await classifier.classify("show me the status");
      expect(result).toBeNull();
    });

    it("calls the API and returns structured intent on success", async () => {
      const responseJson = JSON.stringify({
        intent: "status_query",
        confidence: 0.95,
        entities: {},
      });

      globalThis.fetch = mockFetchResponse(responseJson);

      const classifier = createLLMIntentClassifier({
        apiKey: "test-key",
        fallbackToRegex: true,
      });

      const result = await classifier.classify("how is everything going?");

      expect(result).not.toBeNull();
      expect(result!.type).toBe("status_query");
      expect(result!.confidence).toBe(0.95);
      expect(result!.raw).toBe("how is everything going?");
    });

    it("clamps confidence to 0-1 range", async () => {
      const responseJson = JSON.stringify({
        intent: "execute_intent",
        confidence: 1.5,
      });

      globalThis.fetch = mockFetchResponse(responseJson);

      const classifier = createLLMIntentClassifier({
        apiKey: "test-key",
      });

      const result = await classifier.classify("build something");
      expect(result).not.toBeNull();
      expect(result!.confidence).toBe(1);
    });

    it("returns null on API failure when fallback is enabled", async () => {
      globalThis.fetch = mockFetchResponse("", false, 500);

      const classifier = createLLMIntentClassifier({
        apiKey: "test-key",
        fallbackToRegex: true,
      });

      const result = await classifier.classify("do something");
      expect(result).toBeNull();
    });

    it("returns general_question on API failure when fallback is disabled", async () => {
      globalThis.fetch = mockFetchResponse("", false, 500);

      const classifier = createLLMIntentClassifier({
        apiKey: "test-key",
        fallbackToRegex: false,
      });

      const result = await classifier.classify("do something");
      expect(result).not.toBeNull();
      expect(result!.type).toBe("general_question");
      expect(result!.confidence).toBe(0.1);
    });

    it("passes context to the API call", async () => {
      const responseJson = JSON.stringify({
        intent: "project_query",
        confidence: 0.9,
      });

      const mockFetch = mockFetchResponse(responseJson);
      globalThis.fetch = mockFetch;

      const classifier = createLLMIntentClassifier({
        apiKey: "test-key",
      });

      await classifier.classify("show me project alpha", {
        projectNames: ["alpha", "beta"],
        recentTaskTitles: ["fix auth", "add tests"],
        activeAgentCount: 2,
      });

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const callArgs = mockFetch.mock.calls[0]!;
      const body = JSON.parse(callArgs[1].body as string) as Record<string, unknown>;
      const system = body["system"] as string;
      expect(system).toContain("alpha");
      expect(system).toContain("beta");
      expect(system).toContain("2 agent");
    });

    it("handles autonomy_config intent", async () => {
      const responseJson = JSON.stringify({
        intent: "autonomy_config",
        confidence: 0.92,
        entities: { autonomyAction: "auto-approve" },
      });

      globalThis.fetch = mockFetchResponse(responseJson);

      const classifier = createLLMIntentClassifier({
        apiKey: "test-key",
      });

      const result = await classifier.classify("auto-approve test changes");
      expect(result).not.toBeNull();
      expect(result!.type).toBe("autonomy_config");
    });

    it("includes conversation history in messages", async () => {
      const responseJson = JSON.stringify({
        intent: "approve_action",
        confidence: 0.95,
      });

      const mockFetch = mockFetchResponse(responseJson);
      globalThis.fetch = mockFetch;

      const classifier = createLLMIntentClassifier({
        apiKey: "test-key",
      });

      await classifier.classify("yes", {
        conversationHistory: [
          { role: "user", content: "fix auth bug" },
          { role: "assistant", content: "Shall I proceed?" },
        ],
      });

      const callArgs = mockFetch.mock.calls[0]!;
      const body = JSON.parse(callArgs[1].body as string) as Record<string, unknown>;
      const messages = body["messages"] as Array<{ role: string; content: string }>;
      expect(messages.length).toBe(3); // 2 history + 1 current
      expect(messages[0]!.content).toBe("fix auth bug");
      expect(messages[2]!.content).toBe("yes");
    });
  });

  describe("_parseResponse", () => {
    it("parses valid JSON response", () => {
      const classifier = createLLMIntentClassifier({});
      const result = classifier._parseResponse(
        JSON.stringify({
          intent: "task_query",
          confidence: 0.88,
        }),
        "show tasks",
      );

      expect(result).not.toBeNull();
      expect(result!.type).toBe("task_query");
      expect(result!.confidence).toBe(0.88);
    });

    it("extracts JSON from markdown code blocks", () => {
      const classifier = createLLMIntentClassifier({});
      const result = classifier._parseResponse(
        '```json\n{"intent": "help_request", "confidence": 0.9}\n```',
        "help",
      );

      expect(result).not.toBeNull();
      expect(result!.type).toBe("help_request");
    });

    it("returns null for invalid JSON", () => {
      const classifier = createLLMIntentClassifier({});
      const result = classifier._parseResponse("not json at all", "test");
      expect(result).toBeNull();
    });

    it("returns null for invalid intent type", () => {
      const classifier = createLLMIntentClassifier({});
      const result = classifier._parseResponse(
        JSON.stringify({ intent: "invalid_type", confidence: 0.9 }),
        "test",
      );
      expect(result).toBeNull();
    });

    it("defaults confidence to 0.7 when not a number", () => {
      const classifier = createLLMIntentClassifier({});
      const result = classifier._parseResponse(
        JSON.stringify({ intent: "status_query", confidence: "high" }),
        "status",
      );

      expect(result).not.toBeNull();
      expect(result!.confidence).toBe(0.7);
    });

    it("extracts entities from response", () => {
      const classifier = createLLMIntentClassifier({});
      const result = classifier._parseResponse(
        JSON.stringify({
          intent: "execute_intent",
          confidence: 0.85,
          entities: {
            projectName: "alpha",
            taskDescription: "fix the auth bug",
          },
        }),
        "fix auth bug in alpha",
      );

      expect(result).not.toBeNull();
      expect(result!.entities).toBeDefined();
      expect(result!.entities!["projectName"]).toBe("alpha");
    });

    it("handles clarification needed response", () => {
      const classifier = createLLMIntentClassifier({});
      const result = classifier._parseResponse(
        JSON.stringify({
          intent: "general_question",
          confidence: 0.4,
          clarificationNeeded: true,
          clarificationMessage: "Could you be more specific?",
        }),
        "do that thing",
      );

      expect(result).not.toBeNull();
      expect(result!.clarificationNeeded).toBe(true);
      expect(result!.clarificationMessage).toBe("Could you be more specific?");
    });
  });

  describe("_buildSystemPrompt", () => {
    it("includes all intent types", () => {
      const classifier = createLLMIntentClassifier({});
      const prompt = classifier._buildSystemPrompt();

      expect(prompt).toContain("status_query");
      expect(prompt).toContain("execute_intent");
      expect(prompt).toContain("autonomy_config");
      expect(prompt).toContain("general_question");
    });

    it("includes context when provided", () => {
      const classifier = createLLMIntentClassifier({});
      const prompt = classifier._buildSystemPrompt({
        projectNames: ["fennec", "dashboard"],
        recentTaskTitles: ["implement auth"],
        activeAgentCount: 3,
      });

      expect(prompt).toContain("fennec");
      expect(prompt).toContain("dashboard");
      expect(prompt).toContain("implement auth");
      expect(prompt).toContain("3 agent");
    });
  });
});
