"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import type { Notification, NotificationType } from "@/types/notification";
import { useWebSocket } from "@/contexts/websocket-context";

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

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [notifications, setNotifications] = useState<Notification[]>([]);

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

  // Subscribe to real WebSocket events for notifications
  const { createUserConnection } = useWebSocket();

  useEffect(() => {
    const conn = createUserConnection();

    const unsub = conn.subscribe("notification", (event) => {
      if (event.type !== "notification") return;
      addNotification({
        type: mapNotificationType(event.level, event.metadata),
        title: event.title ?? "Notification",
        description: event.message ?? "",
      });
    });

    return () => {
      unsub();
      conn.close();
    };
  }, [createUserConnection, addNotification]);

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

function mapNotificationType(
  level: string | undefined,
  metadata?: Record<string, unknown>,
): NotificationType {
  if (metadata?.type === "task_completed") return "task_completed";
  if (metadata?.type === "task_failed") return "task_failed";
  if (metadata?.type === "budget_alert") return "budget_alert";
  if (metadata?.type === "sprint_completed") return "sprint_completed";
  if (level === "error") return "task_failed";
  return "agent_message";
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx)
    throw new Error(
      "useNotifications must be used within NotificationProvider",
    );
  return ctx;
}
