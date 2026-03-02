"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { Avatar } from "./avatar";
import { AgentActivity } from "./agent-activity";

const MAX_VISIBLE_AVATARS = 5;

export function PresenceBar() {
  const { users, agents, isLoading } = usePresence();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const onlineUsers = users.filter((u) => u.online);
  const offlineUsers = users.filter((u) => !u.online);
  const visibleUsers = users.slice(0, MAX_VISIBLE_AVATARS);
  const overflow = users.length - MAX_VISIBLE_AVATARS;

  // Close on outside click
  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
      setOpen(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [open, handleClickOutside]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-1">
        <div className="h-6 w-6 animate-pulse rounded-full bg-bg-elevated" />
        <div className="h-6 w-6 animate-pulse rounded-full bg-bg-elevated" />
      </div>
    );
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Collapsed bar: avatars + agent count */}
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-bg-elevated"
        aria-label="Team presence"
        aria-expanded={open}
      >
        {/* User avatars */}
        <div className="flex -space-x-1.5">
          {visibleUsers.map((u) => (
            <Avatar
              key={u.userId}
              userId={u.userId}
              name={u.name}
              size="sm"
              showOnline={u.online}
            />
          ))}
          {overflow > 0 && (
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-bg-elevated text-[10px] font-medium text-text-muted ring-2 ring-bg-page">
              +{overflow}
            </div>
          )}
        </div>

        {/* Agent count badge */}
        {agents.length > 0 && (
          <div className="ml-1 flex items-center gap-1 rounded-full bg-fennec-blue-500/15 px-1.5 py-0.5">
            <span className="h-1.5 w-1.5 rounded-full bg-fennec-blue-400 animate-pulse" />
            <span className="text-[10px] font-medium text-fennec-blue-300">
              {agents.length}
            </span>
          </div>
        )}
      </button>

      {/* Expanded dropdown */}
      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-64 rounded-lg border border-border-subtle bg-bg-surface shadow-xl">
          {/* Online members */}
          {onlineUsers.length > 0 && (
            <div className="border-b border-border-subtle">
              <div className="px-3 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-text-muted">
                Online ({onlineUsers.length})
              </div>
              {onlineUsers.map((u) => (
                <div key={u.userId} className="flex items-center gap-2 px-3 py-1.5">
                  <Avatar userId={u.userId} name={u.name} size="sm" showOnline />
                  <div className="flex flex-col min-w-0">
                    <span className="truncate text-[11px] text-text-primary">{u.name}</span>
                    <span className="truncate text-[10px] text-text-muted">{u.role}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Offline members */}
          {offlineUsers.length > 0 && (
            <div className="border-b border-border-subtle">
              <div className="px-3 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-text-muted">
                Offline ({offlineUsers.length})
              </div>
              {offlineUsers.map((u) => (
                <div key={u.userId} className="flex items-center gap-2 px-3 py-1.5 opacity-50">
                  <Avatar userId={u.userId} name={u.name} size="sm" />
                  <div className="flex flex-col min-w-0">
                    <span className="truncate text-[11px] text-text-primary">{u.name}</span>
                    <span className="truncate text-[10px] text-text-muted">{u.role}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Active agents */}
          <div>
            <div className="px-3 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-text-muted">
              Agents ({agents.length})
            </div>
            <AgentActivity agents={agents} />
          </div>
        </div>
      )}
    </div>
  );
}
