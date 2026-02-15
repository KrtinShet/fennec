import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { ChannelManager } from "../channel-manager";
import type { RealtimeSocket } from "../channel-manager";
import type { ChannelId } from "../types";
import {
  broadcastAgentOutput,
  broadcastStatusChange,
  broadcastTurnComplete,
} from "../channels/thread-channel";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

function createMockSocket(): RealtimeSocket & { sent: string[] } {
  const mock = {
    sent: [] as string[],
    readyState: 1,
    send(data: string) {
      mock.sent.push(data);
    },
    close() {},
    ping() {},
  };
  return mock;
}

describe("thread-channel", () => {
  let manager: ChannelManager;
  let ws: ReturnType<typeof createMockSocket>;

  beforeEach(() => {
    manager = new ChannelManager();
    ws = createMockSocket();
    manager.join(`thread:${VALID_UUID}` as ChannelId, ws);
  });

  afterEach(() => {
    manager.destroy();
  });

  describe("broadcastAgentOutput", () => {
    it("broadcasts AgentOutputEvent with correct fields", () => {
      broadcastAgentOutput(manager, VALID_UUID, "Hello world", "assistant");

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.type).toBe("agent_output");
      expect(msg.event.content).toBe("Hello world");
      expect(msg.event.messageType).toBe("assistant");
      expect(msg.event.timestamp).toBeDefined();
    });

    it("passes optional fields from options", () => {
      broadcastAgentOutput(manager, VALID_UUID, "content", "tool_use", {
        sessionId: "sess-1",
        parentToolUseId: "tool-abc",
        metadata: { key: "value" },
      });

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.sessionId).toBe("sess-1");
      expect(msg.event.parentToolUseId).toBe("tool-abc");
      expect(msg.event.metadata).toEqual({ key: "value" });
    });
  });

  describe("broadcastStatusChange", () => {
    it("broadcasts StatusChangeEvent with fromStatus and toStatus", () => {
      broadcastStatusChange(manager, VALID_UUID, "idle", "running");

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.type).toBe("status_change");
      expect(msg.event.fromStatus).toBe("idle");
      expect(msg.event.toStatus).toBe("running");
    });
  });

  describe("broadcastTurnComplete", () => {
    it("broadcasts TurnCompleteEvent with sessionId", () => {
      broadcastTurnComplete(manager, VALID_UUID, "sess-123");

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.type).toBe("turn_complete");
      expect(msg.event.sessionId).toBe("sess-123");
    });

    it("includes optional messageSummary", () => {
      broadcastTurnComplete(manager, VALID_UUID, "sess-123", "Summary text");

      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.messageSummary).toBe("Summary text");
    });
  });

  describe("invalid threadId", () => {
    it("rejects non-UUID threadId", () => {
      broadcastAgentOutput(manager, "invalid", "content", "assistant");
      expect(ws.sent).toHaveLength(0);
    });

    it("rejects empty threadId", () => {
      broadcastAgentOutput(manager, "", "content", "assistant");
      expect(ws.sent).toHaveLength(0);
    });
  });
});
