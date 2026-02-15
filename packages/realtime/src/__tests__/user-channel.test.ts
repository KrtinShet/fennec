import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { ChannelManager } from "../channel-manager";
import type { RealtimeSocket } from "../channel-manager";
import type { ChannelId } from "../types";
import {
  broadcastThreadUpdate,
  broadcastTaskUpdate,
  broadcastSprintUpdate,
  broadcastNotification,
  broadcastToWorkspaceMembers,
  broadcastNewMessage,
} from "../channels/user-channel";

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

describe("user-channel", () => {
  let manager: ChannelManager;

  beforeEach(() => {
    vi.useFakeTimers();
    manager = new ChannelManager();
  });

  afterEach(() => {
    manager.destroy();
    vi.useRealTimers();
  });

  describe("broadcastThreadUpdate", () => {
    it("sends ThreadUpdateEvent to user channel", () => {
      const userId = "user-thread-update";
      const ws = createMockSocket();
      manager.join(`user:${userId}` as ChannelId, ws);

      broadcastThreadUpdate(manager, userId, "t-1", { status: "active" });

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.type).toBe("thread_update");
      expect(msg.event.threadId).toBe("t-1");
      expect(msg.event.update).toEqual({ status: "active" });
    });
  });

  describe("broadcastTaskUpdate", () => {
    it("sends TaskUpdateEvent with fieldChanged, oldValue, newValue", () => {
      const userId = "user-task-update";
      const ws = createMockSocket();
      manager.join(`user:${userId}` as ChannelId, ws);

      broadcastTaskUpdate(manager, userId, "task-1", "status", {
        taskTitle: "My Task",
        oldValue: "todo",
        newValue: "done",
      });

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.type).toBe("task_update");
      expect(msg.event.taskId).toBe("task-1");
      expect(msg.event.fieldChanged).toBe("status");
      expect(msg.event.oldValue).toBe("todo");
      expect(msg.event.newValue).toBe("done");
      expect(msg.event.taskTitle).toBe("My Task");
    });
  });

  describe("broadcastSprintUpdate", () => {
    it("sends SprintUpdateEvent with sprintId and status", () => {
      const userId = "user-sprint-update";
      const ws = createMockSocket();
      manager.join(`user:${userId}` as ChannelId, ws);

      broadcastSprintUpdate(manager, userId, "sprint-1", "active", "Sprint 1");

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.type).toBe("sprint_update");
      expect(msg.event.sprintId).toBe("sprint-1");
      expect(msg.event.status).toBe("active");
      expect(msg.event.sprintName).toBe("Sprint 1");
    });
  });

  describe("broadcastNotification", () => {
    it("sends NotificationEvent with title, message, level", () => {
      const userId = "user-notif";
      const ws = createMockSocket();
      manager.join(`user:${userId}` as ChannelId, ws);

      broadcastNotification(manager, userId, {
        title: "Alert",
        message: "Something happened",
        level: "warn",
      });

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.type).toBe("notification");
      expect(msg.event.title).toBe("Alert");
      expect(msg.event.message).toBe("Something happened");
      expect(msg.event.level).toBe("warn");
    });

    it("defaults level to info when not provided", () => {
      const userId = "user-notif-default";
      const ws = createMockSocket();
      manager.join(`user:${userId}` as ChannelId, ws);

      broadcastNotification(manager, userId, {
        title: "Info",
        message: "FYI",
      });

      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.level).toBe("info");
    });
  });

  describe("broadcastToWorkspaceMembers", () => {
    it("broadcasts same event to multiple user channels", () => {
      const ws1 = createMockSocket();
      const ws2 = createMockSocket();
      manager.join("user:member-1" as ChannelId, ws1);
      manager.join("user:member-2" as ChannelId, ws2);

      broadcastToWorkspaceMembers(manager, ["member-1", "member-2"], {
        type: "thread_update",
        threadId: "t-shared",
        update: { status: "done" },
        timestamp: new Date().toISOString(),
      });

      expect(ws1.sent).toHaveLength(1);
      expect(ws2.sent).toHaveLength(1);

      const msg1 = JSON.parse(ws1.sent[0]);
      const msg2 = JSON.parse(ws2.sent[0]);
      expect(msg1.event.threadId).toBe("t-shared");
      expect(msg2.event.threadId).toBe("t-shared");
    });
  });

  describe("broadcastNewMessage", () => {
    it("sends notification with new_message metadata", () => {
      const userId = "user-new-msg";
      const ws = createMockSocket();
      manager.join(`user:${userId}` as ChannelId, ws);

      broadcastNewMessage(manager, userId, "thread-99", "Hello!", "My Thread");

      expect(ws.sent).toHaveLength(1);
      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.type).toBe("notification");
      expect(msg.event.title).toBe("New message in My Thread");
      expect(msg.event.message).toBe("Hello!");
      expect(msg.event.metadata).toEqual({
        threadId: "thread-99",
        notificationType: "new_message",
      });
    });

    it("truncates preview to 200 chars", () => {
      const userId = "user-trunc";
      const ws = createMockSocket();
      manager.join(`user:${userId}` as ChannelId, ws);

      const longPreview = "x".repeat(300);
      broadcastNewMessage(manager, userId, "thread-long", longPreview);

      const msg = JSON.parse(ws.sent[0]);
      expect(msg.event.message).toHaveLength(200);
    });
  });

  describe("debounce", () => {
    it("suppresses rapid duplicate broadcasts for same threadId", () => {
      const userId = "user-debounce";
      const ws = createMockSocket();
      manager.join(`user:${userId}` as ChannelId, ws);

      // First call goes through
      broadcastThreadUpdate(manager, userId, "debounce-thread-1", {
        v: 1,
      });
      // Second call within 1s is suppressed
      broadcastThreadUpdate(manager, userId, "debounce-thread-1", {
        v: 2,
      });

      expect(ws.sent).toHaveLength(1);

      // Advance past debounce window
      vi.advanceTimersByTime(1001);

      // Third call goes through
      broadcastThreadUpdate(manager, userId, "debounce-thread-1", {
        v: 3,
      });

      expect(ws.sent).toHaveLength(2);
    });
  });

  describe("fire-and-forget", () => {
    it("broadcasting to disconnected user does not throw", () => {
      // No socket joined for this user — broadcast should not throw
      expect(() => {
        broadcastNotification(manager, "nonexistent-user", {
          title: "Ghost",
          message: "No one is listening",
        });
      }).not.toThrow();
    });
  });
});
