import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SlackClient } from "../client.js";

const mockFetch = vi.fn();

describe("SlackClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // ---- sendWebhook ----

  describe("sendWebhook", () => {
    it("sends a message to the webhook URL", async () => {
      mockFetch.mockResolvedValueOnce({ ok: true });

      const client = new SlackClient("https://hooks.slack.com/services/T00/B00/xxx");
      await client.sendWebhook({ text: "Hello from Fennec" });

      expect(mockFetch).toHaveBeenCalledOnce();
      const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("https://hooks.slack.com/services/T00/B00/xxx");
      expect(options.method).toBe("POST");
      expect((options.headers as Record<string, string>)["Content-Type"]).toBe(
        "application/json",
      );

      const body = JSON.parse(options.body as string) as { text: string };
      expect(body.text).toBe("Hello from Fennec");
    });

    it("sends blocks and attachments", async () => {
      mockFetch.mockResolvedValueOnce({ ok: true });

      const client = new SlackClient("https://hooks.slack.com/services/T00/B00/xxx");
      await client.sendWebhook({
        text: "fallback",
        blocks: [
          {
            type: "header",
            text: { type: "plain_text", text: "Header" },
          },
        ],
        attachments: [
          { color: "#ff0000", title: "Alert", text: "Something happened" },
        ],
      });

      const body = JSON.parse(
        (mockFetch.mock.calls[0] as [string, RequestInit])[1].body as string,
      ) as { text: string; blocks: unknown[]; attachments: unknown[] };
      expect(body.blocks).toHaveLength(1);
      expect(body.attachments).toHaveLength(1);
    });

    it("throws on HTTP error", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 403 });

      const client = new SlackClient("https://hooks.slack.com/services/T00/B00/xxx");

      await expect(client.sendWebhook({ text: "test" })).rejects.toThrow(
        "Slack webhook error: 403",
      );
    });
  });

  // ---- postMessage ----

  describe("postMessage", () => {
    it("sends a message via Bot API", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true }),
      });

      const client = new SlackClient(
        "https://hooks.slack.com/services/T00/B00/xxx",
        "xoxb-test-token",
      );
      await client.postMessage("#fennec-alerts", { text: "Bot message" });

      expect(mockFetch).toHaveBeenCalledOnce();
      const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("https://slack.com/api/chat.postMessage");
      expect((options.headers as Record<string, string>)["Authorization"]).toBe(
        "Bearer xoxb-test-token",
      );

      const body = JSON.parse(options.body as string) as {
        channel: string;
        text: string;
      };
      expect(body.channel).toBe("#fennec-alerts");
      expect(body.text).toBe("Bot message");
    });

    it("throws when no bot token is configured", async () => {
      const client = new SlackClient("https://hooks.slack.com/services/T00/B00/xxx");

      await expect(
        client.postMessage("#general", { text: "test" }),
      ).rejects.toThrow("Bot token required for postMessage");
    });

    it("throws on HTTP error", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 401 });

      const client = new SlackClient(
        "https://hooks.slack.com/services/T00/B00/xxx",
        "xoxb-test-token",
      );

      await expect(
        client.postMessage("#general", { text: "test" }),
      ).rejects.toThrow("Slack API error: 401");
    });

    it("throws on Slack API error response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: false, error: "channel_not_found" }),
      });

      const client = new SlackClient(
        "https://hooks.slack.com/services/T00/B00/xxx",
        "xoxb-test-token",
      );

      await expect(
        client.postMessage("#nonexistent", { text: "test" }),
      ).rejects.toThrow("Slack API error: channel_not_found");
    });
  });
});
