"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  useNotifications,
  useUnreadCount,
  useMarkRead,
  useMarkAllRead,
} from "@/hooks/use-notifications";
import type { AppNotification } from "@/lib/types";

const NOTIF_PREFS_KEY = "fennec:notification-prefs";

function getNotifPrefs(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(NOTIF_PREFS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, boolean>;
  } catch { /* ignore */ }
  return {};
}

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function typeIcon(type: string): string {
  switch (type) {
    case "task_completed": return "check";
    case "task_failed": return "x";
    case "agent_spawned": return "play";
    case "agent_completed": return "stop";
    default: return "bell";
  }
}

function TypeIcon({ type }: { type: string }) {
  const icon = typeIcon(type);
  const colorClass =
    type === "task_completed" || type === "agent_completed"
      ? "text-teal-400"
      : type === "task_failed"
        ? "text-fennec-red-400"
        : "text-text-secondary";

  return (
    <span className={`flex h-6 w-6 items-center justify-center rounded-full bg-bg-surface text-xs ${colorClass}`}>
      {icon === "check" && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      )}
      {icon === "x" && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      )}
      {icon === "play" && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
      )}
      {icon === "stop" && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="6" width="12" height="12" />
        </svg>
      )}
      {icon === "bell" && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      )}
    </span>
  );
}

function NotificationItem({
  notification,
  onRead,
}: {
  notification: AppNotification;
  onRead: (n: AppNotification) => void;
}) {
  const isUnread = !notification.readAt;

  return (
    <button
      onClick={() => onRead(notification)}
      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-bg-surface"
    >
      <TypeIcon type={notification.type} />
      <div className="min-w-0 flex-1">
        <p className={`text-xs truncate ${isUnread ? "text-text-primary font-medium" : "text-text-secondary"}`}>
          {notification.title}
        </p>
        {notification.body && (
          <p className="mt-0.5 text-[11px] text-text-muted truncate">{notification.body}</p>
        )}
        <p className="mt-1 text-[10px] text-text-muted">{timeAgo(notification.createdAt)}</p>
      </div>
      {isUnread && (
        <span className="mt-1 h-2 w-2 flex-shrink-0 rounded-full bg-fennec-red-400" />
      )}
    </button>
  );
}

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { data: notifications } = useNotifications({ limit: 20 });
  const unreadCount = useUnreadCount();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClick);
      return () => document.removeEventListener("mousedown", handleClick);
    }
  }, [open]);

  const handleRead = (n: AppNotification) => {
    if (!n.readAt) {
      markRead.mutate(n.id);
    }
    // Navigate based on metadata
    const meta = n.metadata;
    if (typeof meta["taskId"] === "string" && typeof meta["projectId"] === "string") {
      router.push(`/projects/${meta["projectId"]}/board`);
      setOpen(false);
    }
  };

  // Re-read prefs whenever dropdown opens
  const prefs = useMemo(() => (open ? getNotifPrefs() : {}), [open]);
  const allItems = notifications ?? [];
  const items = allItems.filter((n) => prefs[n.type] !== false);
  const count = unreadCount.data ?? 0;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-bg-surface hover:text-text-primary"
        title="Notifications"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {count > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-fennec-red-500 px-1 text-[9px] font-bold text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-full top-0 z-50 ml-2 w-80 overflow-hidden rounded-xl border border-border-default bg-bg-page shadow-2xl shadow-black/40">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
            <h3 className="text-sm font-semibold text-text-primary">Notifications</h3>
            {count > 0 && (
              <button
                onClick={() => markAllRead.mutate()}
                className="text-[11px] text-teal-400 transition-colors hover:text-teal-300"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-text-muted">
                No notifications
              </div>
            ) : (
              <div className="divide-y divide-border-subtle">
                {items.map((n) => (
                  <NotificationItem key={n.id} notification={n} onRead={handleRead} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
