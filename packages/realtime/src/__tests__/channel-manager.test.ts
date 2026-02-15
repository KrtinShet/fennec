import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { ChannelManager } from "../channel-manager";
import type { RealtimeSocket } from "../channel-manager";
import type { ChannelId } from "../types";

function createMockSocket(): RealtimeSocket & {
  sent: string[];
  closed: boolean;
  pinged: boolean;
} {
  const mock = {
    sent: [] as string[],
    closed: false,
    pinged: false,
    readyState: 1, // OPEN
    send(data: string) {
      mock.sent.push(data);
    },
    close() {
      mock.closed = true;
    },
    ping() {
      mock.pinged = true;
    },
  };
  return mock;
}

describe("ChannelManager", () => {
  let manager: ChannelManager;

  beforeEach(() => {
    manager = new ChannelManager();
  });

  afterEach(() => {
    manager.destroy();
  });

  describe("join/leave", () => {
    it("join adds socket to channel, leave removes it", () => {
      const ws = createMockSocket();
      const channel = "thread:abc" as ChannelId;

      manager.join(channel, ws);
      expect(manager.getConnectionCount(channel)).toBe(1);

      manager.leave(channel, ws);
      expect(manager.getConnectionCount(channel)).toBe(0);
    });

    it("one socket joins two channels, leaveAll removes from both", () => {
      const ws = createMockSocket();
      const ch1 = "thread:ch1" as ChannelId;
      const ch2 = "user:ch2" as ChannelId;

      manager.join(ch1, ws);
      manager.join(ch2, ws);
      expect(manager.getConnectionCount(ch1)).toBe(1);
      expect(manager.getConnectionCount(ch2)).toBe(1);

      manager.leaveAll(ws);
      expect(manager.getConnectionCount(ch1)).toBe(0);
      expect(manager.getConnectionCount(ch2)).toBe(0);
    });
  });

  describe("broadcast", () => {
    it("sends message to all OPEN sockets in channel", () => {
      const ws1 = createMockSocket();
      const ws2 = createMockSocket();
      const wsOther = createMockSocket();
      const channel = "thread:abc" as ChannelId;
      const otherChannel = "thread:other" as ChannelId;

      manager.join(channel, ws1);
      manager.join(channel, ws2);
      manager.join(otherChannel, wsOther);

      manager.broadcast(channel, {
        type: "status_change",
        fromStatus: "idle",
        toStatus: "running",
        timestamp: new Date().toISOString(),
      });

      expect(ws1.sent).toHaveLength(1);
      expect(ws2.sent).toHaveLength(1);
      expect(wsOther.sent).toHaveLength(0);

      const parsed = JSON.parse(ws1.sent[0]);
      expect(parsed.channel).toBe(channel);
      expect(parsed.event.type).toBe("status_change");
    });

    it("skips non-OPEN sockets", () => {
      const wsOpen = createMockSocket();
      const wsClosed = createMockSocket();
      wsClosed.readyState = 0; // CONNECTING
      const channel = "thread:abc" as ChannelId;

      manager.join(channel, wsOpen);
      manager.join(channel, wsClosed);

      manager.broadcast(channel, {
        type: "status_change",
        fromStatus: "idle",
        toStatus: "running",
        timestamp: new Date().toISOString(),
      });

      expect(wsOpen.sent).toHaveLength(1);
      expect(wsClosed.sent).toHaveLength(0);
    });

    it("no-op on empty channel", () => {
      // Should not throw
      expect(() => {
        manager.broadcast("thread:nonexistent" as ChannelId, {
          type: "status_change",
          fromStatus: "idle",
          toStatus: "running",
          timestamp: new Date().toISOString(),
        });
      }).not.toThrow();
    });
  });

  describe("getChannels", () => {
    it("returns list of active channel names", () => {
      const ws = createMockSocket();
      manager.join("thread:a" as ChannelId, ws);
      manager.join("user:b" as ChannelId, ws);

      const channels = manager.getChannels();
      expect(channels).toContain("thread:a");
      expect(channels).toContain("user:b");
      expect(channels).toHaveLength(2);
    });
  });

  describe("getConnectionCount", () => {
    it("returns channel-specific count when channelId provided", () => {
      const ws1 = createMockSocket();
      const ws2 = createMockSocket();
      const ch = "thread:x" as ChannelId;

      manager.join(ch, ws1);
      manager.join(ch, ws2);

      expect(manager.getConnectionCount(ch)).toBe(2);
    });

    it("returns total connections without channelId", () => {
      const ws1 = createMockSocket();
      const ws2 = createMockSocket();

      manager.join("thread:a" as ChannelId, ws1);
      manager.join("user:b" as ChannelId, ws2);

      expect(manager.getConnectionCount()).toBe(2);
    });
  });

  describe("heartbeat", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("pings sockets at heartbeat interval", () => {
      const ws = createMockSocket();
      manager.join("thread:hb" as ChannelId, ws);
      manager.startHeartbeat();

      vi.advanceTimersByTime(30_000);
      expect(ws.pinged).toBe(true);
    });

    it("closes stale connections after missed heartbeats", () => {
      const ws = createMockSocket();
      manager.join("thread:hb" as ChannelId, ws);
      manager.startHeartbeat();

      // Heartbeat fires at 30s, 60s, 90s, 120s. At 120s tick, elapsed since
      // lastPong (set at join time) is 120s > 90s stale threshold.
      vi.advanceTimersByTime(120_000);

      expect(ws.closed).toBe(true);
      expect(manager.getConnectionCount()).toBe(0);
    });

    it("recordPong prevents stale closure", () => {
      const ws = createMockSocket();
      manager.join("thread:hb" as ChannelId, ws);
      manager.startHeartbeat();

      // Advance 30s, then record pong
      vi.advanceTimersByTime(30_000);
      manager.recordPong(ws);

      // Advance another 30s, record pong again
      vi.advanceTimersByTime(30_000);
      manager.recordPong(ws);

      // Advance another 30s, record pong again
      vi.advanceTimersByTime(30_000);
      manager.recordPong(ws);

      // Socket should still be alive
      expect(ws.closed).toBe(false);
      expect(manager.getConnectionCount()).toBe(1);
    });
  });

  describe("idle cleanup", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("cleans up idle thread channels after 30 minutes", () => {
      const ws = createMockSocket();
      manager.join("thread:idle-test" as ChannelId, ws);
      manager.startIdleCleanup();

      // Advance past THREAD_IDLE_MS (30 min) + IDLE_CHECK_INTERVAL (60s)
      vi.advanceTimersByTime(31 * 60_000);

      expect(ws.closed).toBe(true);
      expect(manager.getChannels()).not.toContain("thread:idle-test");
    });

    it("does NOT clean up user channels", () => {
      const ws = createMockSocket();
      manager.join("user:keep-alive" as ChannelId, ws);
      manager.startIdleCleanup();

      // Advance well past any idle timeout
      vi.advanceTimersByTime(60 * 60_000);

      expect(ws.closed).toBe(false);
      expect(manager.getChannels()).toContain("user:keep-alive");
    });
  });

  describe("destroy", () => {
    it("closes all sockets and clears all state", () => {
      const ws1 = createMockSocket();
      const ws2 = createMockSocket();

      manager.join("thread:d1" as ChannelId, ws1);
      manager.join("user:d2" as ChannelId, ws2);

      manager.destroy();

      expect(ws1.closed).toBe(true);
      expect(ws2.closed).toBe(true);
      expect(manager.getChannels()).toHaveLength(0);
      expect(manager.getConnectionCount()).toBe(0);
    });
  });
});
