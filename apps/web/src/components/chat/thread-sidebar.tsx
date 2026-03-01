"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useChatThreads } from "@/hooks/use-queries";
import { api } from "@/lib/api";
import type { ChatThread } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diff = now - date;
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

interface ThreadSidebarProps {
  projectId?: string;
  activeThreadId?: string;
  onThreadSelect: (threadId: string) => void;
}

export function ThreadSidebar({ projectId, activeThreadId, onThreadSelect }: ThreadSidebarProps) {
  const queryClient = useQueryClient();
  const { data: threads, isLoading } = useChatThreads(projectId);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const createThread = useMutation({
    mutationFn: () => api.chat.threads.create({
      title: "New Thread",
      projectId,
    }),
    onSuccess: (thread: ChatThread) => {
      void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
      onThreadSelect(thread.id);
    },
  });

  const deleteThread = useMutation({
    mutationFn: (id: string) => api.chat.threads.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
      setDeleteConfirmId(null);
    },
  });

  const sortedThreads = [...(threads ?? [])].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  return (
    <div className="flex h-full w-[280px] flex-col border-r border-border-default bg-bg-sunken">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Threads
        </span>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => createThread.mutate()}
          disabled={createThread.isPending}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          New
        </Button>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="space-y-2 p-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        )}

        {!isLoading && sortedThreads.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="text-text-muted/30 mb-3">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <p className="text-xs text-text-muted">No threads yet</p>
            <p className="mt-1 text-[11px] text-text-muted/60">Start a new conversation</p>
          </div>
        )}

        {sortedThreads.map((thread) => (
          <div key={thread.id} className="relative">
            <button
              onClick={() => onThreadSelect(thread.id)}
              className={`group flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors ${
                activeThreadId === thread.id
                  ? "bg-bg-surface border-l-2 border-l-fennec-red-400"
                  : "hover:bg-bg-surface border-l-2 border-l-transparent"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`truncate text-sm font-medium ${
                  activeThreadId === thread.id ? "text-text-primary" : "text-text-secondary"
                }`}>
                  {thread.title}
                </span>
                <span className="shrink-0 text-[10px] text-text-muted">
                  {formatRelativeTime(thread.updatedAt)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {thread.projectId && (
                  <span className="text-[10px] text-teal-400/70 truncate">
                    Project-scoped
                  </span>
                )}
                <span className={`text-[10px] font-medium ${
                  (thread.mode ?? "planning") === "execution"
                    ? "text-fennec-red-400/70"
                    : "text-teal-400/50"
                }`}>
                  {(thread.mode ?? "planning") === "execution" ? "exec" : "plan"}
                </span>
              </div>
            </button>

            {/* Delete button on hover */}
            {deleteConfirmId === thread.id ? (
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 animate-fade-in">
                <button
                  onClick={() => deleteThread.mutate(thread.id)}
                  className="rounded px-2 py-0.5 text-[10px] font-medium text-fennec-red-300 bg-fennec-red-900/40 hover:bg-fennec-red-900/60 transition-colors"
                >
                  Delete
                </button>
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="rounded px-2 py-0.5 text-[10px] font-medium text-text-muted hover:text-text-secondary transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setDeleteConfirmId(thread.id)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-text-muted/0 hover:text-text-secondary group-hover:text-text-muted/40 transition-colors"
                title="Delete thread"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
