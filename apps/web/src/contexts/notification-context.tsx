"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import type { Notification } from "@/types/notification";
import { getMockEventEmitter, type MockEvent } from "@/api/mock/events";

interface NotificationContextValue {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (n: Omit<Notification, "id" | "timestamp" | "read">) => void;
  markAsRead: (id: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

const MAX_NOTIFICATIONS = 20;

let idCounter = 0;
function genNotificationId(): string {
  idCounter = (idCounter + 1) % Number.MAX_SAFE_INTEGER;
  return `notif_${Date.now()}_${idCounter}`;
}

function mapEventToNotification(
  event: MockEvent,
): Omit<Notification, "id" | "timestamp" | "read"> | null {
  switch (event.type) {
    case "task_status_change": {
      if (event.to === "done") {
        return {
          type: "task_completed",
          title: "Task completed",
          description: `Task ${event.taskId} moved from ${event.from} to done`,
        };
      }
      if (event.to === "failed") {
        return {
          type: "task_failed",
          title: "Task failed",
          description: `Task ${event.taskId} failed (was ${event.from})`,
        };
      }
      return null;
    }
    case "cost_update": {
      if (event.total > 8) {
        return {
          type: "budget_alert",
          title: "Budget alert",
          description: `Workspace spending reached $${event.total.toFixed(2)}`,
        };
      }
      return null;
    }
    case "activity_event": {
      if (event.activityType === "task_completed") {
        return {
          type: "task_completed",
          title: "Task completed",
          description: event.description,
        };
      }
      if (event.activityType === "task_failed") {
        return {
          type: "task_failed",
          title: "Task failed",
          description: event.description,
        };
      }
      return null;
    }
    case "agent_output": {
      // Only surface interesting agent messages (roughly 1 in 5)
      if (Math.random() < 0.2) {
        return {
          type: "agent_message",
          title: event.agentName,
          description: event.line,
        };
      }
      return null;
    }
    default:
      return null;
  }
}

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const mountedRef = useRef(true);

  const addNotification = useCallback(
    (n: Omit<Notification, "id" | "timestamp" | "read">) => {
      const notification: Notification = {
        ...n,
        id: genNotificationId(),
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) =>
        [notification, ...prev].slice(0, MAX_NOTIFICATIONS),
      );
    },
    [],
  );

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Subscribe to mock realtime events and generate notifications
  useEffect(() => {
    mountedRef.current = true;
    const emitter = getMockEventEmitter();

    const handler = (event: MockEvent) => {
      if (!mountedRef.current) return;
      const mapped = mapEventToNotification(event);
      if (mapped) {
        const notification: Notification = {
          ...mapped,
          id: genNotificationId(),
          timestamp: new Date().toISOString(),
          read: false,
        };
        setNotifications((prev) =>
          [notification, ...prev].slice(0, MAX_NOTIFICATIONS),
        );
      }
    };

    const unsubscribe = emitter.on("*", handler);
    return () => {
      mountedRef.current = false;
      unsubscribe();
    };
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        addNotification,
        markAsRead,
        markAllRead,
        clearAll,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx)
    throw new Error(
      "useNotifications must be used within NotificationProvider",
    );
  return ctx;
}
