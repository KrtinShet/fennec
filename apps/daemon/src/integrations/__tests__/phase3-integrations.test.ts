/**
 * Phase 3 Integration Tests — Slack bot, Discord bot, webhook routes,
 * LLM classifier, and notification manager.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "node:crypto";
import { createSlackBot } from "../slack-bot.js";
import type { SlackEvent, SlackSlashCommand } from "../slack-bot.js";
import { createDiscordBot } from "../discord-bot.js";
import type { DiscordInteraction } from "../discord-bot.js";
import { FeedbackPipeline, createFetchLLMClassifier } from "../../services/feedback-pipeline.js";
import type { LLMClassifier } from "../../services/feedback-pipeline.js";
import { DrizzleFeedbackStore } from "../../stores/feedback-store.js";
import { createNotificationManager } from "../../services/notification-manager.js";
import { webhookRoutes } from "../../routes/webhooks.js";

// ── Helpers ──────────────────────────────────────────────

function makeMockLog() {
  return {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  };
}

function makeMockEventBus() {
  const handlers: Record<string, Array<(data: unknown) => void>> = {};
  return {
    emit: vi.fn(async (_event: string, _data: unknown) => {}),
    on: vi.fn((event: string, handler: (data: unknown) => void) => {
      if (!handlers[event]) handlers[event] = [];
      handlers[event]!.push(handler);
    }),
    _fire(event: string, data: unknown) {
      for (const h of handlers[event] ?? []) h(data);
    },
  };
}

function makeFeedbackPipeline() {
  const store = new DrizzleFeedbackStore();
  const eventBus = makeMockEventBus();
  const pipeline = new FeedbackPipeline({ feedbackStore: store, eventBus });
  return { pipeline, store, eventBus };
}

// ── Slack Bot Tests ──────────────────────────────────────

describe("SlackBot", () => {
  const signingSecret = "test-signing-secret-1234";

  function createBot(overrides?: Partial<Parameters<typeof createSlackBot>[0]>) {
    const { pipeline } = makeFeedbackPipeline();
    const log = makeMockLog();
    const eventBus = makeMockEventBus();
    const bot = createSlackBot(
      {
        signingSecret,
        botToken: "xoxb-test-token",
        feedbackChannels: ["C123"],
        projectMapping: { C123: "proj-1" },
        ...overrides,
      },
      { feedbackPipeline: pipeline, eventBus, log },
    );
    return { bot, log, eventBus, pipeline };
  }

  describe("verifySignature", () => {
    it("should verify a valid Slack signature", () => {
      const { bot } = createBot();
      const timestamp = String(Math.floor(Date.now() / 1000));
      const body = '{"type":"url_verification","challenge":"abc"}';
      const sigBaseString = `v0:${timestamp}:${body}`;
      const hmac = crypto
        .createHmac("sha256", signingSecret)
        .update(sigBaseString)
        .digest("hex");
      const signature = `v0=${hmac}`;

      expect(bot.verifySignature(timestamp, body, signature)).toBe(true);
    });

    it("should reject an invalid signature", () => {
      const { bot } = createBot();
      const timestamp = String(Math.floor(Date.now() / 1000));
      const body = '{"type":"event_callback"}';

      expect(bot.verifySignature(timestamp, body, "v0=bad")).toBe(false);
    });

    it("should reject old timestamps (replay protection)", () => {
      const { bot } = createBot();
      const oldTimestamp = String(Math.floor(Date.now() / 1000) - 600);
      const body = "test";
      const sigBaseString = `v0:${oldTimestamp}:${body}`;
      const hmac = crypto
        .createHmac("sha256", signingSecret)
        .update(sigBaseString)
        .digest("hex");

      expect(bot.verifySignature(oldTimestamp, body, `v0=${hmac}`)).toBe(false);
    });

    it("should skip verification when no signing secret configured", () => {
      const { bot } = createBot({ signingSecret: undefined });

      expect(bot.verifySignature("123", "body", "v0=anything")).toBe(true);
    });
  });

  describe("handleEvent", () => {
    it("should respond to url_verification challenge", async () => {
      const { bot } = createBot();
      const event: SlackEvent = {
        type: "url_verification",
        challenge: "test-challenge-123",
      };

      const result = await bot.handleEvent(event);
      expect(result.statusCode).toBe(200);
      expect(result.body).toEqual({ challenge: "test-challenge-123" });
    });

    it("should process message events from configured channels", async () => {
      const { bot } = createBot();
      // Stub fetch for the sendMessage call
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200 }));

      const event: SlackEvent = {
        type: "event_callback",
        event: {
          type: "message",
          text: "This page is broken and crashes",
          user: "U123",
          channel: "C123",
          ts: "1234567890.123456",
        },
      };

      const result = await bot.handleEvent(event);
      expect(result.statusCode).toBe(200);

      vi.unstubAllGlobals();
    });

    it("should process app_mention events", async () => {
      const { bot } = createBot();
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200 }));

      const event: SlackEvent = {
        type: "event_callback",
        event: {
          type: "app_mention",
          text: "Can you add a new feature for export?",
          user: "U456",
          channel: "C123",
          ts: "1234567890.654321",
        },
      };

      const result = await bot.handleEvent(event);
      expect(result.statusCode).toBe(200);

      vi.unstubAllGlobals();
    });

    it("should ignore bot messages", async () => {
      const { bot, eventBus } = createBot();
      const event: SlackEvent = {
        type: "event_callback",
        event: {
          type: "message",
          text: "Hello",
          bot_id: "B123",
          channel: "C123",
        },
      };

      const result = await bot.handleEvent(event);
      expect(result.statusCode).toBe(200);
      expect(eventBus.emit).not.toHaveBeenCalled();
    });

    it("should ignore messages from non-monitored channels", async () => {
      const { bot, eventBus } = createBot();
      const event: SlackEvent = {
        type: "event_callback",
        event: {
          type: "message",
          text: "Hello from another channel",
          user: "U123",
          channel: "C999",
        },
      };

      const result = await bot.handleEvent(event);
      expect(result.statusCode).toBe(200);
      expect(eventBus.emit).not.toHaveBeenCalled();
    });
  });

  describe("handleSlashCommand", () => {
    it("should handle /fennec-status command", async () => {
      const { bot } = createBot();
      const command: SlackSlashCommand = {
        command: "/fennec-status",
        text: "",
        response_url: "https://hooks.slack.com/...",
        user_id: "U123",
        user_name: "testuser",
        channel_id: "C123",
        channel_name: "general",
        team_id: "T123",
        trigger_id: "trigger123",
      };

      const result = await bot.handleSlashCommand(command);
      expect(result.statusCode).toBe(200);
      const body = result.body as { response_type: string; text: string };
      expect(body.response_type).toBe("ephemeral");
      expect(body.text).toContain("proj-1");
    });

    it("should handle /fennec-task command with text", async () => {
      const { bot } = createBot();
      const command: SlackSlashCommand = {
        command: "/fennec-task",
        text: "Add dark mode to the dashboard",
        response_url: "https://hooks.slack.com/...",
        user_id: "U123",
        user_name: "testuser",
        channel_id: "C123",
        channel_name: "general",
        team_id: "T123",
        trigger_id: "trigger123",
      };

      const result = await bot.handleSlashCommand(command);
      expect(result.statusCode).toBe(200);
      const body = result.body as { response_type: string; text: string };
      expect(body.response_type).toBe("in_channel");
      expect(body.text).toContain("Feedback ingested");
    });

    it("should show usage when /fennec-task has no text", async () => {
      const { bot } = createBot();
      const command: SlackSlashCommand = {
        command: "/fennec-task",
        text: "",
        response_url: "https://hooks.slack.com/...",
        user_id: "U123",
        user_name: "testuser",
        channel_id: "C123",
        channel_name: "general",
        team_id: "T123",
        trigger_id: "trigger123",
      };

      const result = await bot.handleSlashCommand(command);
      expect(result.statusCode).toBe(200);
      const body = result.body as { text: string };
      expect(body.text).toContain("Usage");
    });

    it("should handle unknown commands", async () => {
      const { bot } = createBot();
      const command: SlackSlashCommand = {
        command: "/unknown-cmd",
        text: "",
        response_url: "",
        user_id: "U123",
        user_name: "testuser",
        channel_id: "C123",
        channel_name: "general",
        team_id: "T123",
        trigger_id: "trigger123",
      };

      const result = await bot.handleSlashCommand(command);
      const body = result.body as { text: string };
      expect(body.text).toContain("Unknown command");
    });
  });
});

// ── Discord Bot Tests ────────────────────────────────────

describe("DiscordBot", () => {
  function createBot() {
    const { pipeline } = makeFeedbackPipeline();
    const log = makeMockLog();
    const eventBus = makeMockEventBus();
    const bot = createDiscordBot(
      {
        webhookUrl: "https://discord.com/api/webhooks/test",
        botToken: "test-discord-token",
        guildId: "guild-1",
        projectMapping: { "chan-1": "proj-1" },
      },
      {
        feedbackPipeline: pipeline,
        eventBus,
        log,
      },
    );
    return { bot, log, eventBus, pipeline };
  }

  describe("handleInteraction", () => {
    it("should respond to PING with PONG", async () => {
      const { bot } = createBot();
      const interaction: DiscordInteraction = {
        type: 1, // PING
        id: "int-1",
        token: "tok-1",
      };

      const result = await bot.handleInteraction(interaction);
      expect(result.type).toBe(1); // PONG
    });

    it("should handle /status slash command", async () => {
      const { bot } = createBot();
      const interaction: DiscordInteraction = {
        type: 2, // APPLICATION_COMMAND
        id: "int-2",
        token: "tok-2",
        data: { name: "status" },
        channel_id: "chan-1",
      };

      const result = await bot.handleInteraction(interaction);
      expect(result.type).toBe(4); // CHANNEL_MESSAGE
      expect(result.data?.embeds?.[0]?.title).toBe("Fennec Status");
    });

    it("should handle /feedback slash command", async () => {
      const { bot } = createBot();
      const interaction: DiscordInteraction = {
        type: 2,
        id: "int-3",
        token: "tok-3",
        data: {
          name: "feedback",
          options: [{ name: "text", value: "The app crashes when I click submit" }],
        },
        channel_id: "chan-1",
        member: { user: { id: "u1", username: "testuser" } },
      };

      const result = await bot.handleInteraction(interaction);
      expect(result.type).toBe(4);
      const embed = result.data?.embeds?.[0];
      expect(embed?.title).toBe("Feedback Received");
    });

    it("should handle approve button interaction", async () => {
      const { bot, eventBus } = createBot();
      const interaction: DiscordInteraction = {
        type: 3, // MESSAGE_COMPONENT
        id: "int-4",
        token: "tok-4",
        data: { custom_id: "approve_abc-123" },
        member: { user: { id: "u1", username: "approver" } },
      };

      const result = await bot.handleInteraction(interaction);
      expect(result.type).toBe(7); // UPDATE_MESSAGE
      expect(eventBus.emit).toHaveBeenCalledWith("approval.approved", expect.objectContaining({
        approvalId: "abc-123",
      }));
    });

    it("should handle reject button interaction", async () => {
      const { bot, eventBus } = createBot();
      const interaction: DiscordInteraction = {
        type: 3,
        id: "int-5",
        token: "tok-5",
        data: { custom_id: "reject_xyz-456" },
        member: { user: { id: "u1", username: "rejector" } },
      };

      const result = await bot.handleInteraction(interaction);
      expect(result.type).toBe(7);
      expect(eventBus.emit).toHaveBeenCalledWith("approval.rejected", expect.objectContaining({
        approvalId: "xyz-456",
      }));
    });

    it("should handle unknown command gracefully", async () => {
      const { bot } = createBot();
      const interaction: DiscordInteraction = {
        type: 2,
        id: "int-6",
        token: "tok-6",
        data: { name: "nonexistent" },
      };

      const result = await bot.handleInteraction(interaction);
      expect(result.type).toBe(4);
      expect(result.data?.content).toContain("Unknown command");
    });
  });

  describe("autoWire", () => {
    it("should register event handlers on EventBus", () => {
      const { bot, eventBus } = createBot();
      bot.autoWire();

      expect(eventBus.on).toHaveBeenCalledWith("task.completed", expect.any(Function));
      expect(eventBus.on).toHaveBeenCalledWith("task.failed", expect.any(Function));
      expect(eventBus.on).toHaveBeenCalledWith("approval.requested", expect.any(Function));
      expect(eventBus.on).toHaveBeenCalledWith("impact.detected", expect.any(Function));
    });
  });
});

// ── Webhook Routes Tests ─────────────────────────────────

describe("webhookRoutes", () => {
  function createApp() {
    const { pipeline } = makeFeedbackPipeline();
    const log = makeMockLog();
    const eventBus = makeMockEventBus();

    const slackBot = createSlackBot(
      { signingSecret: "secret", botToken: "tok", feedbackChannels: [] },
      { feedbackPipeline: pipeline, eventBus, log },
    );
    const discordBot = createDiscordBot(
      { webhookUrl: "https://discord.com/hooks/test" },
      { feedbackPipeline: pipeline, eventBus, log },
    );

    const app = webhookRoutes({
      slackBot,
      discordBot,
      feedbackPipeline: pipeline,
      log,
    });

    return { app, pipeline };
  }

  it("should handle Slack url_verification via /api/webhooks/slack/events", async () => {
    const { app } = createApp();
    const body = JSON.stringify({ type: "url_verification", challenge: "ch123" });

    const res = await app.request("/api/webhooks/slack/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ challenge: "ch123" });
  });

  it("should return 503 when Slack bot is not configured", async () => {
    const { pipeline } = makeFeedbackPipeline();
    const log = makeMockLog();
    const app = webhookRoutes({
      feedbackPipeline: pipeline,
      log,
    });

    const res = await app.request("/api/webhooks/slack/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "url_verification" }),
    });

    expect(res.status).toBe(503);
  });

  it("should handle Discord PING via /api/webhooks/discord", async () => {
    const { app } = createApp();

    const res = await app.request("/api/webhooks/discord", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: 1, id: "1", token: "t" }),
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.type).toBe(1); // PONG
  });

  it("should process GitHub issue webhook", async () => {
    const { app } = createApp();

    const res = await app.request("/api/webhooks/github", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-github-event": "issues",
      },
      body: JSON.stringify({
        action: "opened",
        issue: {
          title: "Bug: login page broken",
          body: "The login page crashes with an error when I submit",
          number: 42,
          user: { login: "octocat" },
        },
        repository: { full_name: "org/repo" },
      }),
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.feedbackId).toBeDefined();
    expect(json.category).toBe("bug");
  });

  it("should skip non-relevant GitHub events", async () => {
    const { app } = createApp();

    const res = await app.request("/api/webhooks/github", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-github-event": "push",
      },
      body: JSON.stringify({ ref: "refs/heads/main" }),
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.skipped).toBe(true);
  });

  it("should handle generic webhook", async () => {
    const { app } = createApp();

    const res = await app.request("/api/webhooks/generic", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: "The search feature is really slow and needs optimization",
        projectId: "proj-x",
        source: "api",
      }),
    });

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.feedbackId).toBeDefined();
  });

  it("should reject generic webhook with missing content", async () => {
    const { app } = createApp();

    const res = await app.request("/api/webhooks/generic", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: "proj-x" }),
    });

    expect(res.status).toBe(400);
  });
});

// ── LLM Classifier Tests ────────────────────────────────

describe("LLM Classifier", () => {
  it("should use LLM classifier when available", async () => {
    const store = new DrizzleFeedbackStore();
    const eventBus = makeMockEventBus();
    const mockLLM: LLMClassifier = {
      classify: vi.fn().mockResolvedValue({
        category: "bug",
        priority: "high",
        summary: "Login page crashes on submit",
        actionItems: ["Fix form validation", "Add error boundary"],
        suggestedTaskTitle: "Fix login page crash",
        confidence: 0.95,
      }),
    };

    const pipeline = new FeedbackPipeline({
      feedbackStore: store,
      eventBus,
      llmClassifier: mockLLM,
    });

    const result = await pipeline.ingest({
      projectId: "proj-1",
      source: "api",
      content: "The login page crashes when I submit the form",
    });

    expect(mockLLM.classify).toHaveBeenCalledWith(
      "The login page crashes when I submit the form",
    );
    expect(result.classification.category).toBe("bug");
    expect(result.classification.confidence).toBe(0.95);
    expect(result.classification.suggestedTaskTitle).toBe("Fix login page crash");
    expect(result.classification.llmSummary).toBe("Login page crashes on submit");
    expect(result.classification.llmActionItems).toEqual([
      "Fix form validation",
      "Add error boundary",
    ]);
  });

  it("should fall back to keyword heuristics when LLM fails", async () => {
    const store = new DrizzleFeedbackStore();
    const eventBus = makeMockEventBus();
    const mockLLM: LLMClassifier = {
      classify: vi.fn().mockRejectedValue(new Error("API error")),
    };

    const pipeline = new FeedbackPipeline({
      feedbackStore: store,
      eventBus,
      llmClassifier: mockLLM,
    });

    const result = await pipeline.ingest({
      projectId: "proj-1",
      source: "api",
      content: "This bug causes crashes and errors",
    });

    // Should fall back to keyword classification
    expect(result.classification.category).toBe("bug");
    expect(result.classification.matchedKeywords.length).toBeGreaterThan(0);
  });

  it("should use keyword heuristics when no LLM configured", async () => {
    const store = new DrizzleFeedbackStore();
    const pipeline = new FeedbackPipeline({ feedbackStore: store });

    const result = await pipeline.ingest({
      projectId: "proj-1",
      source: "api",
      content: "Can you add support for CSV export?",
    });

    expect(result.classification.category).toBe("feature");
    expect(result.classification.matchedKeywords).toContain("add");
    expect(result.classification.matchedKeywords).toContain("support");
  });

  it("createFetchLLMClassifier constructs proper configuration", () => {
    const classifier = createFetchLLMClassifier({
      apiKey: "test-key",
      apiUrl: "https://api.test.com/v1/messages",
      model: "claude-test",
    });

    expect(classifier).toBeDefined();
    expect(typeof classifier.classify).toBe("function");
  });
});

// ── Notification Manager Tests ───────────────────────────

describe("NotificationManager", () => {
  it("should route notifications to Slack when configured", async () => {
    const slackSendMessage = vi.fn().mockResolvedValue(undefined);
    const slackBot = {
      handleEvent: vi.fn(),
      handleSlashCommand: vi.fn(),
      sendMessage: slackSendMessage,
      verifySignature: vi.fn(),
    };
    const eventBus = makeMockEventBus();

    const manager = createNotificationManager({
      slackBot,
      eventBus,
    });

    await manager.notify({
      title: "Task Done",
      message: "Task X completed successfully.",
      level: "success",
    });

    expect(slackSendMessage).toHaveBeenCalledTimes(1);
    expect(slackSendMessage).toHaveBeenCalledWith(
      "general",
      expect.stringContaining("Task Done"),
    );
  });

  it("should route notifications to Discord when configured", async () => {
    const discordSendMessage = vi.fn().mockResolvedValue(undefined);
    const discordBot = {
      handleInteraction: vi.fn(),
      sendMessage: discordSendMessage,
      sendApprovalRequest: vi.fn(),
      autoWire: vi.fn(),
    };
    const eventBus = makeMockEventBus();

    const manager = createNotificationManager({
      discordBot,
      eventBus,
    });

    await manager.notify({
      title: "Build Failed",
      message: "Build #42 failed.",
      level: "error",
    });

    expect(discordSendMessage).toHaveBeenCalledTimes(1);
    expect(discordSendMessage).toHaveBeenCalledWith(
      "",
      expect.objectContaining({
        embed: expect.objectContaining({
          title: "Build Failed",
          color: 0xe74c3c, // error color
        }),
      }),
    );
  });

  it("should route notifications to desktop when configured", async () => {
    const desktopSend = vi.fn().mockResolvedValue(undefined);
    const desktopNotifier = { send: desktopSend };
    const eventBus = makeMockEventBus();

    const manager = createNotificationManager({
      desktopNotifier,
      eventBus,
    });

    await manager.notify({
      title: "Info",
      message: "Something happened.",
      level: "info",
    });

    expect(desktopSend).toHaveBeenCalledTimes(1);
    expect(desktopSend).toHaveBeenCalledWith(
      expect.stringContaining("Info"),
      "Something happened.",
    );
  });

  it("should only send to specified channels", async () => {
    const slackSendMessage = vi.fn().mockResolvedValue(undefined);
    const discordSendMessage = vi.fn().mockResolvedValue(undefined);
    const slackBot = {
      handleEvent: vi.fn(),
      handleSlashCommand: vi.fn(),
      sendMessage: slackSendMessage,
      verifySignature: vi.fn(),
    };
    const discordBot = {
      handleInteraction: vi.fn(),
      sendMessage: discordSendMessage,
      sendApprovalRequest: vi.fn(),
      autoWire: vi.fn(),
    };
    const eventBus = makeMockEventBus();

    const manager = createNotificationManager({
      slackBot,
      discordBot,
      eventBus,
    });

    await manager.notify({
      title: "Slack Only",
      message: "Only for Slack.",
      level: "info",
      channels: ["slack"],
    });

    expect(slackSendMessage).toHaveBeenCalledTimes(1);
    expect(discordSendMessage).not.toHaveBeenCalled();
  });

  it("should auto-wire to EventBus and send on task.completed", async () => {
    const slackSendMessage = vi.fn().mockResolvedValue(undefined);
    const slackBot = {
      handleEvent: vi.fn(),
      handleSlashCommand: vi.fn(),
      sendMessage: slackSendMessage,
      verifySignature: vi.fn(),
    };
    const eventBus = makeMockEventBus();

    const manager = createNotificationManager({
      slackBot,
      eventBus,
    });
    manager.autoWire();

    // Simulate a task.completed event
    eventBus._fire("task.completed", {
      taskId: "task-1",
      projectId: "proj-1",
      title: "Implement login",
    });

    // Allow microtask to complete
    await new Promise((r) => setTimeout(r, 10));

    expect(slackSendMessage).toHaveBeenCalled();
  });

  it("should handle no channels configured gracefully", async () => {
    const eventBus = makeMockEventBus();
    const manager = createNotificationManager({ eventBus });

    // Should not throw
    await manager.notify({
      title: "No Channels",
      message: "Nowhere to send.",
      level: "info",
    });
  });
});
