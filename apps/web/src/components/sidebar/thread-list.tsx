"use client";

import { usePathname, useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import { useGetThreads } from "@/api/thread";
import { cn } from "@/lib/utils";

interface Thread {
  id: string;
  title: string | null;
  updated_at?: string;
  created_at?: string;
}

interface ThreadListProps {
  collapsed?: boolean;
  maxThreads?: number;
  showHeader?: boolean;
}

function sortByDate(threads: Thread[]): Thread[] {
  return [...threads].sort((a, b) => {
    const dateA = new Date(a.updated_at || a.created_at || "").getTime();
    const dateB = new Date(b.updated_at || b.created_at || "").getTime();
    return dateB - dateA;
  });
}

export function ThreadList({
  collapsed,
  maxThreads,
  showHeader,
}: ThreadListProps) {
  const { currentWorkspace } = useWorkspace();
  const { currentProject } = useProject();
  const pathname = usePathname();
  const router = useRouter();
  const { threads, threadsLoading: loading } = useGetThreads(
    currentProject?.id ?? "",
    currentWorkspace?.id ?? "",
  );

  // Hide entire section when there are no threads (and not loading)
  if (!loading && threads.length === 0) {
    return null;
  }

  if (collapsed) {
    if (threads.length === 0) return null;
    return (
      <div className="flex flex-col items-center gap-0.5 py-1">
        {threads.slice(0, 3).map((t) => {
          const active = pathname === `/chat/${t.id}`;
          return (
            <button
              key={t.id}
              onClick={() => router.push(`/chat/${t.id}`)}
              title={t.title || "Untitled"}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60",
              )}
            >
              <MessageSquare className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>
    );
  }

  const sorted = sortByDate(threads);
  const displayThreads = maxThreads ? sorted.slice(0, maxThreads) : sorted;
  const hasMore = maxThreads ? sorted.length > maxThreads : false;

  return (
    <div className="flex flex-col px-2 py-0.5">
      {loading && threads.length === 0 && (
        <div className="space-y-1 px-1 py-1">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-7 animate-pulse rounded-md bg-sidebar-accent/40"
            />
          ))}
        </div>
      )}

      {showHeader && threads.length > 0 && (
        <div className="mx-0.5 mb-1 border-t border-sidebar-border/30 pt-2">
          <span className="text-[11px] font-medium text-muted-foreground/50">
            Recent threads
          </span>
        </div>
      )}

      {displayThreads.map((thread) => {
        const active = pathname === `/chat/${thread.id}`;
        return (
          <button
            key={thread.id}
            onClick={() => router.push(`/chat/${thread.id}`)}
            className={cn(
              "flex w-full items-center rounded-md px-2.5 h-7 text-[13px] text-left transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )}
          >
            <span className="truncate">
              {thread.title || "New conversation"}
            </span>
          </button>
        );
      })}

      {hasMore && (
        <button
          onClick={() => router.push("/chat")}
          className="mt-0.5 px-2.5 py-1 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors text-left"
        >
          View all threads
        </button>
      )}
    </div>
  );
}
