"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { MessageInput } from "@/components/chat/message-input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import { useGetThreads, useCreateThread } from "@/api/thread";
import { useGetWorkspaces } from "@/api/workspace";
import {
  Code,
  Bug,
  Lightbulb,
  Layers,
  FileText,
  ClipboardList,
  MessageSquare,
  Map,
  Hash,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ThreadType, AgentType, ExtendedThread } from "@/types/chat";
import { AgentSelector } from "@/components/thread/agent-selector";

// ─── Thread type configuration ───────────────────────────────────────────

const THREAD_TYPE_CONFIG: Record<
  ThreadType,
  { icon: React.ElementType; label: string; color: string; bg: string }
> = {
  meeting_notes: {
    icon: FileText,
    label: "Meeting Notes",
    color: "text-amber-400",
    bg: "bg-amber-500/10 border-amber-500/20",
  },
  brainstorm: {
    icon: Lightbulb,
    label: "Brainstorm",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10 border-yellow-500/20",
  },
  planning: {
    icon: Map,
    label: "Planning",
    color: "text-blue-400",
    bg: "bg-blue-500/10 border-blue-500/20",
  },
  debug: {
    icon: Bug,
    label: "Debug",
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/20",
  },
  freeform: {
    icon: MessageSquare,
    label: "Freeform",
    color: "text-purple-400",
    bg: "bg-purple-500/10 border-purple-500/20",
  },
};

// ─── Suggestions ──────────────────────────────────────────────────────────

const SUGGESTIONS: {
  icon: React.ElementType;
  label: string;
  prompt: string;
  threadType: ThreadType;
}[] = [
  {
    icon: Code,
    label: "Create a feature",
    prompt: "Help me plan and implement a new feature",
    threadType: "planning",
  },
  {
    icon: Bug,
    label: "Fix a bug",
    prompt: "Help me debug and fix an issue",
    threadType: "debug",
  },
  {
    icon: Lightbulb,
    label: "Explore codebase",
    prompt: "Help me understand the codebase architecture",
    threadType: "brainstorm",
  },
  {
    icon: Layers,
    label: "Plan a sprint",
    prompt: "Help me plan tasks for the next sprint",
    threadType: "planning",
  },
  {
    icon: FileText,
    label: "Meeting notes",
    prompt: "Paste meeting notes for requirement extraction",
    threadType: "meeting_notes",
  },
  {
    icon: ClipboardList,
    label: "Client requirements",
    prompt: "Help me gather and organize client requirements",
    threadType: "freeform",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────

function formatRelativeTime(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    const now = Date.now();
    const diffMs = now - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHrs = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return "just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHrs < 24) return `${diffHrs}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

// ─── Thread type badge (small) ────────────────────────────────────────────

function ThreadTypeBadge({ type }: { type: ThreadType }) {
  const config = THREAD_TYPE_CONFIG[type];
  const Icon = config.icon;
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[10px] font-medium gap-1 px-1.5 py-0 border",
        config.bg,
        config.color,
      )}
    >
      <Icon className="h-2.5 w-2.5" />
      {config.label}
    </Badge>
  );
}

// ─── Recent threads loading skeleton ──────────────────────────────────────

function RecentThreadsSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-xl border border-border/40 bg-card/40 px-4 py-3"
        >
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-3.5 w-40" />
          <div className="flex-1" />
          <Skeleton className="h-4 w-16 rounded-full" />
          <Skeleton className="h-3 w-12" />
        </div>
      ))}
    </div>
  );
}

// ─── Recent thread row ────────────────────────────────────────────────────

function RecentThreadRow({ thread }: { thread: ExtendedThread }) {
  const router = useRouter();
  const config = THREAD_TYPE_CONFIG[thread.type];
  const Icon = config.icon;

  return (
    <button
      onClick={() => router.push(`/chat/${thread.id}`)}
      className="group flex items-center gap-3 w-full rounded-xl border border-border/40 bg-card/40 px-4 py-3 text-left transition-all duration-200 hover:bg-card/70 hover:border-border/60 hover:shadow-sm"
    >
      <div
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
          config.bg,
        )}
      >
        <Icon className={cn("h-3.5 w-3.5", config.color)} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground/90 truncate group-hover:text-foreground transition-colors">
          {thread.title}
        </p>
        <p className="text-xs text-muted-foreground/50 truncate mt-0.5">
          {thread.lastMessagePreview}
        </p>
      </div>
      <ThreadTypeBadge type={thread.type} />
      <div className="flex items-center gap-3 text-[11px] text-muted-foreground/40 shrink-0">
        <span className="flex items-center gap-1">
          <Hash className="h-2.5 w-2.5" />
          {thread.messageCount}
        </span>
        <span>{formatRelativeTime(thread.updatedAt)}</span>
      </div>
      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/30 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN PAGE COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export default function ChatPage() {
  const router = useRouter();
  const { currentWorkspace } = useWorkspace();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const [sending, setSending] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<AgentType>("claude");

  // Data for recent threads
  const { workspaces } = useGetWorkspaces();
  const mockWorkspace = workspaces[0] ?? null;
  const workspaceId = currentWorkspace?.id || mockWorkspace?.id || "";
  const { threads, threadsLoading } = useGetThreads(projectId, workspaceId);
  const createThread = useCreateThread(workspaceId, projectId);

  // Get last 5 threads sorted by updatedAt
  const recentThreads = useMemo(() => {
    return [...threads]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, 5);
  }, [threads]);

  const handleSend = useCallback(
    async (content: string, threadType: ThreadType = "freeform") => {
      if (!workspaceId) return;
      setSending(true);
      const title = content.slice(0, 50).trim() || "New thread";
      const threadId = await createThread.mutateAsync({
        title,
        type: threadType,
        agentType: selectedAgent,
        initialMessage: content,
      });
      router.push(`/chat/${threadId}`);
    },
    [router, workspaceId, createThread, selectedAgent],
  );

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {/* Page header */}
      <div className="shrink-0 flex items-center justify-between px-6 py-2 border-b border-border/50">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Threads</h1>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4">
        <div className="flex flex-col items-center gap-6 animate-fade-in max-w-2xl w-full mx-auto pt-8 pb-8">
          {/* Fennec logo */}
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-background">
            <span className="text-lg font-bold">F</span>
          </div>

          <h1 className="text-2xl font-semibold">What can I help with?</h1>

          {/* Suggestions grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-lg mt-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.label}
                onClick={() => handleSend(s.prompt, s.threadType)}
                disabled={sending || !workspaceId}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40 text-left"
              >
                <s.icon className="h-4 w-4 shrink-0" />
                <span>{s.label}</span>
              </button>
            ))}
          </div>

          {/* Recent Threads section */}
          <div className="w-full max-w-lg mt-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
                Recent Threads
              </h2>
              {recentThreads.length > 0 && (
                <span className="text-[11px] text-muted-foreground/40">
                  {threads.length} total
                </span>
              )}
            </div>

            {threadsLoading ? (
              <RecentThreadsSkeleton />
            ) : recentThreads.length > 0 ? (
              <div className="space-y-1.5">
                {recentThreads.map((thread) => (
                  <RecentThreadRow key={thread.id} thread={thread} />
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center rounded-xl border border-border/30 bg-card/20 py-8 text-center">
                <div>
                  <MessageSquare className="h-5 w-5 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground/40">
                    No threads yet. Start a conversation above.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Input always visible at bottom */}
      <div className="shrink-0 px-4 pb-1 flex items-center gap-2 max-w-2xl mx-auto w-full">
        <span className="text-[10px] text-muted-foreground/50">Agent:</span>
        <AgentSelector
          value={selectedAgent}
          onValueChange={setSelectedAgent}
          className="h-7 text-[11px] w-[120px] border-border/30"
        />
      </div>
      <MessageInput
        onSend={(content) => handleSend(content)}
        disabled={sending}
      />
    </div>
  );
}
