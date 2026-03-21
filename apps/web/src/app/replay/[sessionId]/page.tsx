"use client";

import { use, useState, useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Card, Badge, Button, EmptyState, Skeleton, SectionHeader } from "@/components/ui";
import type { AgentMessage } from "@/lib/types";

/* ─── Message Item ──────────────────────────────────────── */

function MessageItem({ message }: { message: AgentMessage }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = message.content.length > 200;

  const roleColors: Record<string, string> = {
    agent: "text-teal-400",
    system: "text-violet-400",
    user: "text-text-primary",
  };

  const roleBg: Record<string, string> = {
    agent: "bg-teal-500/5 border-teal-500/10",
    system: "bg-violet-500/5 border-violet-500/10",
    user: "bg-bg-sunken border-border-subtle",
  };

  return (
    <div className={`rounded-lg border px-3 py-2 ${roleBg[message.role] ?? "bg-bg-surface border-border-subtle"}`}>
      <div className="flex items-center gap-2 mb-1">
        <span className={`text-[10px] font-semibold uppercase tracking-wider ${roleColors[message.role] ?? "text-text-muted"}`}>
          {message.role}
        </span>
        <span className="text-[10px] text-text-muted/40 font-mono tabular-nums">
          {relativeTime(message.timestamp)}
        </span>
      </div>
      <div className="text-xs text-text-secondary whitespace-pre-wrap leading-relaxed">
        {isLong && !expanded
          ? message.content.slice(0, 200) + "..."
          : message.content}
      </div>
      {isLong && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-1 text-[10px] text-teal-400 hover:text-teal-300 transition-colors"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

/* ─── Replay Detail Page ────────────────────────────────── */

export default function ReplayDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);

  // We need to find the task that owns this session.
  // Try to load from all tasks' sessions.
  const { data: tasks } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => api.tasks.list(),
  });

  const taskList = tasks ?? [];

  // Find which task this session belongs to
  const { data: sessionData, isLoading: sessionLoading } = useQuery({
    queryKey: ["session-lookup", sessionId, taskList.map((t) => t.id)],
    queryFn: async () => {
      for (const task of taskList) {
        try {
          const sessions = await api.tasks.listSessions(task.id);
          const match = sessions.find((s) => s.id === sessionId);
          if (match) {
            return { session: match, taskId: task.id, taskTitle: task.title, projectId: task.projectId };
          }
        } catch {
          // continue
        }
      }
      return null;
    },
    enabled: taskList.length > 0,
  });

  // Load messages for this session
  const { data: messages, isLoading: messagesLoading } = useQuery({
    queryKey: ["session-messages", sessionData?.taskId, sessionId],
    queryFn: () => api.tasks.listSessionMessages(sessionData!.taskId, sessionId),
    enabled: !!sessionData?.taskId,
  });

  const messageList = messages ?? [];
  const session = sessionData?.session;

  // Compute stats from messages
  const stats = useMemo(() => {
    const toolCalls = messageList.filter((m) => m.role === "agent" && m.content.includes("tool_use")).length;
    return {
      totalMessages: messageList.length,
      toolCalls,
      agentMessages: messageList.filter((m) => m.role === "agent").length,
      systemMessages: messageList.filter((m) => m.role === "system").length,
    };
  }, [messageList]);

  const durationMs = session?.endedAt
    ? new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()
    : session
    ? Date.now() - new Date(session.startedAt).getTime()
    : 0;

  const durationStr = durationMs < 60_000
    ? `${Math.round(durationMs / 1000)}s`
    : durationMs < 3_600_000
    ? `${Math.round(durationMs / 60_000)}m`
    : `${(durationMs / 3_600_000).toFixed(1)}h`;

  if (sessionLoading || !tasks) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="h-20 p-4"><Skeleton className="h-full w-full" /></Card>
            ))}
          </div>
          <Card className="h-96 p-4"><Skeleton className="h-full w-full" /></Card>
        </div>
      </div>
    );
  }

  if (!sessionData || !session) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl px-6 py-6">
          <EmptyState title="Session not found" description={`No session found with ID ${sessionId.slice(0, 12)}`} />
          <div className="mt-4 text-center">
            <Link href="/replay">
              <Button variant="secondary" size="sm">Back to replay list</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link href="/replay" className="text-text-muted hover:text-text-secondary transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-text-primary">
              {sessionData.taskTitle}
            </h1>
            <p className="font-mono text-xs text-text-muted/50">
              Session {session.id.slice(0, 12)}
            </p>
          </div>
          <Badge
            variant={
              session.status === "completed" ? "teal" :
              session.status === "errored" ? "red" :
              session.status === "active" ? "teal" :
              "muted"
            }
            dot
            pulse={session.status === "active"}
          >
            {session.status}
          </Badge>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Card className="px-4 py-3">
            <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Duration</span>
            <p className="mt-1 text-lg font-semibold text-text-primary tabular-nums">{durationStr}</p>
          </Card>
          <Card className="px-4 py-3">
            <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Agent Plugin</span>
            <p className="mt-1 text-sm font-medium text-text-primary font-mono">{session.agentPlugin}</p>
          </Card>
          <Card className="px-4 py-3">
            <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Messages</span>
            <p className="mt-1 text-lg font-semibold text-text-primary tabular-nums">{stats.totalMessages}</p>
          </Card>
          <Card className="px-4 py-3">
            <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Started</span>
            <p className="mt-1 text-sm font-medium text-text-secondary">{relativeTime(session.startedAt)}</p>
          </Card>
        </div>

        {/* Session Timeline */}
        <SectionHeader title="Session Timeline" count={messageList.length} />

        {messagesLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-16 p-3"><Skeleton className="h-full w-full" /></Card>
            ))}
          </div>
        ) : messageList.length === 0 ? (
          <EmptyState
            title="No messages recorded"
            description="This session has no recorded messages."
          />
        ) : (
          <div className="space-y-1.5">
            {messageList.map((msg) => (
              <MessageItem key={msg.id} message={msg} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
