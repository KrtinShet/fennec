"use client";

import { useState, useEffect, useCallback, useRef, useMemo, use } from "react";
import Link from "next/link";
import { MessageInput } from "@/components/chat/message-input";
import { ThinkingIndicator } from "@/components/chat/thinking-indicator";
import { TaskProposalCard } from "@/components/chat/task-proposal-card";
import { RequirementSummaryCard } from "@/components/chat/requirement-summary-card";
import { DecisionLogCard } from "@/components/chat/decision-log-card";
import { TaskActionCard } from "@/components/chat/task-action-card";
import { SprintActionCard } from "@/components/chat/sprint-action-card";
import { PRDCard } from "@/components/chat/prd-card";
import { SprintPlanCard } from "@/components/chat/sprint-plan-card";
import { ChatMessage } from "@/components/chat/chat-message";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetMessages, useGetThreads, useSendMessage } from "@/api/thread";
import { useGetWorkspaces } from "@/api/workspace";
import { useProject } from "@/contexts/project-context";
import {
  FileText,
  Lightbulb,
  Map,
  Bug,
  MessageSquare,
  ClipboardList,
  Pencil,
  Check,
  X,
  Clock,
  Hash,
  FolderOpen,
  ChevronRight,
  Terminal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ModelSelector } from "@/components/model-selector";
import { Button } from "@/components/ui/button";
import type {
  Message,
  MessageAttachment,
  TaskProposal,
  RequirementSummary,
  DecisionLog,
  TaskAction,
  SprintAction,
  PRDDraft,
  SprintPlan,
} from "@/types/chat";
import type { ThreadType } from "@/api/mock/data";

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

function tryParseTaskProposal(content: string): TaskProposal | null {
  try {
    const parsed = JSON.parse(content);
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.type === "task_proposal"
    ) {
      return parsed as TaskProposal;
    }
  } catch {
    // Not JSON or not a task proposal
  }
  return null;
}

function tryParseRequirementSummary(
  content: string,
): RequirementSummary | null {
  try {
    const parsed = JSON.parse(content);
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.type === "requirement_summary"
    ) {
      return parsed as RequirementSummary;
    }
  } catch {
    // Not JSON
  }
  return null;
}

function tryParseDecisionLog(content: string): DecisionLog | null {
  try {
    const parsed = JSON.parse(content);
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.type === "decision_log"
    ) {
      return parsed as DecisionLog;
    }
  } catch {
    // Not JSON
  }
  return null;
}

function tryParseTaskAction(content: string): TaskAction | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed === "object" && parsed.type === "task_action") {
      return parsed as TaskAction;
    }
  } catch {
    // Not JSON
  }
  return null;
}

function tryParseSprintAction(content: string): SprintAction | null {
  try {
    const parsed = JSON.parse(content);
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.type === "sprint_action"
    ) {
      return parsed as SprintAction;
    }
  } catch {
    // Not JSON
  }
  return null;
}

function tryParseSprintPlan(content: string): SprintPlan | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed === "object" && parsed.type === "sprint_plan") {
      return parsed as SprintPlan;
    }
  } catch {
    // Not JSON
  }
  return null;
}

function tryParsePRDDraft(content: string): PRDDraft | null {
  try {
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed === "object" && parsed.type === "prd_draft") {
      return parsed as PRDDraft;
    }
  } catch {
    // Not JSON
  }
  return null;
}

// ─── Loading skeleton for the header ──────────────────────────────────────

function HeaderSkeleton() {
  return (
    <div className="flex items-center gap-4 border-b border-border/50 bg-card/50 backdrop-blur-sm px-6 py-3.5">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-5 w-20 rounded-full" />
      <div className="flex-1" />
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-4 w-20" />
    </div>
  );
}

// ─── Loading skeleton for the message area ────────────────────────────────

function MessagesSkeleton() {
  return (
    <div className="mx-auto max-w-3xl flex flex-col gap-6 p-6 flex-1">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className={cn(
            "flex gap-3.5 animate-fade-in",
            i % 2 === 0 ? "" : "justify-end",
          )}
          style={{ animationDelay: `${i * 100}ms` }}
        >
          {i % 2 === 0 && (
            <Skeleton className="h-8 w-8 rounded-full shrink-0" />
          )}
          <div
            className={cn(
              "flex flex-col gap-2",
              i % 2 === 0 ? "flex-1" : "max-w-[70%]",
            )}
          >
            {i % 2 === 0 && <Skeleton className="h-3 w-16" />}
            <Skeleton
              className="rounded-2xl"
              style={{
                height:
                  i === 0
                    ? "56px"
                    : i === 1
                      ? "40px"
                      : i === 2
                        ? "80px"
                        : "44px",
                width: i % 2 === 0 ? "100%" : undefined,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Meeting notes banner ─────────────────────────────────────────────────

function MeetingNotesBanner() {
  return (
    <div className="mx-auto max-w-3xl w-full px-4 pt-4">
      <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 mt-0.5">
          <ClipboardList className="h-4 w-4 text-amber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-amber-300">Meeting Notes</p>
          <p className="text-xs text-amber-400/70 mt-0.5 leading-relaxed">
            Paste your meeting notes and I&apos;ll extract action items,
            decisions, and requirements
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Thread type badge ────────────────────────────────────────────────────

function ThreadTypeBadge({ type }: { type: ThreadType }) {
  const config = THREAD_TYPE_CONFIG[type];
  const Icon = config.icon;
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[11px] font-medium gap-1.5 px-2 py-0.5 border",
        config.bg,
        config.color,
      )}
    >
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}

// ─── Thread context bar ───────────────────────────────────────────────────

function ThreadContextBar({
  workspaceName,
  threadType,
}: {
  workspaceName: string;
  threadType: ThreadType;
}) {
  const config = THREAD_TYPE_CONFIG[threadType];
  return (
    <div className="mx-auto max-w-3xl w-full px-4 pt-4 pb-1">
      <div className="flex items-center gap-2 text-xs text-muted-foreground/50">
        <FolderOpen className="h-3 w-3" />
        <span>{workspaceName}</span>
        <span className="text-muted-foreground/30">/</span>
        <span className={config.color}>{config.label}</span>
      </div>
    </div>
  );
}

// ─── Editable title ───────────────────────────────────────────────────────

function EditableTitle({
  title,
  onSave,
}: {
  title: string;
  onSave: (newTitle: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setValue(title);
  }, [title]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const handleSave = () => {
    const trimmed = value.trim();
    if (trimmed && trimmed !== title) {
      onSave(trimmed);
    } else {
      setValue(title);
    }
    setEditing(false);
  };

  const handleCancel = () => {
    setValue(title);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1.5">
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSave();
            if (e.key === "Escape") handleCancel();
          }}
          onBlur={handleSave}
          className="bg-muted/50 border border-border/60 rounded-lg px-2 py-1 text-sm font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring/40 min-w-[200px]"
        />
        <button
          onClick={handleSave}
          className="flex h-6 w-6 items-center justify-center rounded-md text-emerald-400 hover:bg-emerald-500/10 transition-colors"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={handleCancel}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className="group flex items-center gap-1.5 text-sm font-semibold text-foreground hover:text-foreground/80 transition-colors"
    >
      <span className="truncate max-w-[300px]">{title}</span>
      <Pencil className="h-3 w-3 text-muted-foreground/40 opacity-0 group-hover:opacity-100 transition-opacity" />
    </button>
  );
}

// ─── Enhanced message rendering with special card detection ───────────────

interface EnhancedMessageProps {
  message: Message;
  threadId: string;
  onSendMessage?: (content: string) => void;
}

function EnhancedMessage({
  message,
  threadId,
  onSendMessage,
}: EnhancedMessageProps) {
  if (message.role === "assistant") {
    // Check by explicit messageType first, then fall back to JSON parsing
    if (message.messageType === "task_proposal") {
      const proposal = tryParseTaskProposal(message.content);
      if (proposal) {
        return (
          <div className="flex gap-3.5 px-4 py-4 animate-slide-in-left">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
              <span className="text-xs font-bold">F</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground mb-2">
                Fennec
              </div>
              <TaskProposalCard proposal={proposal} threadId={threadId} />
            </div>
          </div>
        );
      }
    }

    if (message.messageType === "requirement_summary") {
      const reqSummary = tryParseRequirementSummary(message.content);
      if (reqSummary) {
        return (
          <div className="flex gap-3.5 px-4 py-4 animate-slide-in-left">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
              <span className="text-xs font-bold">F</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground mb-2">
                Fennec
              </div>
              <RequirementSummaryCard data={reqSummary} />
            </div>
          </div>
        );
      }
    }

    if (message.messageType === "decision_log") {
      const decLog = tryParseDecisionLog(message.content);
      if (decLog) {
        return (
          <div className="flex gap-3.5 px-4 py-4 animate-slide-in-left">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
              <span className="text-xs font-bold">F</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground mb-2">
                Fennec
              </div>
              <DecisionLogCard data={decLog} />
            </div>
          </div>
        );
      }
    }

    if (message.messageType === "task_action") {
      const taskAction = tryParseTaskAction(message.content);
      if (taskAction) {
        return (
          <div className="flex gap-3.5 px-4 py-4 animate-slide-in-left">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
              <span className="text-xs font-bold">F</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground mb-2">
                Fennec
              </div>
              <TaskActionCard data={taskAction} />
            </div>
          </div>
        );
      }
    }

    if (message.messageType === "sprint_action") {
      const sprintAction = tryParseSprintAction(message.content);
      if (sprintAction) {
        return (
          <div className="flex gap-3.5 px-4 py-4 animate-slide-in-left">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
              <span className="text-xs font-bold">F</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground mb-2">
                Fennec
              </div>
              <SprintActionCard data={sprintAction} />
            </div>
          </div>
        );
      }
    }

    if (message.messageType === "sprint_plan") {
      const sprintPlan = tryParseSprintPlan(message.content);
      if (sprintPlan) {
        return (
          <div className="flex gap-3.5 px-4 py-4 animate-slide-in-left">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
              <span className="text-xs font-bold">F</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground mb-2">
                Fennec
              </div>
              <SprintPlanCard plan={sprintPlan} />
            </div>
          </div>
        );
      }
    }

    if (message.messageType === "prd_draft") {
      const prd = tryParsePRDDraft(message.content);
      if (prd) {
        return (
          <div className="flex gap-3.5 px-4 py-4 animate-slide-in-left">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
              <span className="text-xs font-bold">F</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground mb-2">
                Fennec
              </div>
              <PRDCard
                prd={prd}
                onApprove={() =>
                  onSendMessage?.("PRD approved. Generate sprint plan.")
                }
                onEdit={() =>
                  onSendMessage?.(
                    "I'd like to edit the PRD. Let me suggest changes.",
                  )
                }
                onDismiss={() => {}}
              />
            </div>
          </div>
        );
      }
    }

    // Fallback: try JSON parsing for backward compatibility (no messageType set)
    if (!message.messageType || message.messageType === "text") {
      const proposal = tryParseTaskProposal(message.content);
      if (proposal) {
        return (
          <div className="flex gap-3.5 px-4 py-4 animate-slide-in-left">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
              <span className="text-xs font-bold">F</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground mb-2">
                Fennec
              </div>
              <TaskProposalCard proposal={proposal} threadId={threadId} />
            </div>
          </div>
        );
      }
    }
  }

  return <ChatMessage message={message} threadId={threadId} />;
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN PAGE COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

interface ThreadPageProps {
  params: Promise<{ threadId: string }>;
}

export default function ThreadPage({ params }: ThreadPageProps) {
  const { threadId } = use(params);

  // ── Data hooks ──────────────────────────────────────────────────
  const { workspaces } = useGetWorkspaces();
  const currentWorkspace = workspaces[0] ?? null;
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const workspaceId = currentWorkspace?.id || "";
  const { threads, threadsLoading } = useGetThreads(projectId, workspaceId);
  const { messages, messagesLoading } = useGetMessages(threadId);
  const sendMessage = useSendMessage(threadId);

  // ── Resolve the current thread from mock data ───────────────────────
  const currentThread = useMemo(() => {
    return threads.find((t) => t.id === threadId) || null;
  }, [threads, threadId]);

  // ── Local state ─────────────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [streamStatus, setStreamStatus] = useState<string | null>(null);
  const [streamDetail, setStreamDetail] = useState<string>("");
  const [threadTitle, setThreadTitle] = useState("");
  const [threadModel, setThreadModel] = useState<string>("claude-sonnet-4-5");

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef(0);

  // ── Sync loading state with mock messages ───────────────────────────
  /* eslint-disable react-hooks/set-state-in-effect -- syncing derived state from async query */
  useEffect(() => {
    if (!messagesLoading) {
      setLoading(false);
    }
  }, [messagesLoading]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // ── Sync thread title ───────────────────────────────────────────────
  /* eslint-disable react-hooks/set-state-in-effect -- syncing derived state */
  useEffect(() => {
    if (currentThread) {
      setThreadTitle(currentThread.title);
    }
  }, [currentThread]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // ── Auto-scroll to bottom on new messages ───────────────────────────
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const threshold = 150;
    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <
      threshold;
    if (isNearBottom || messages.length > prevMessageCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevMessageCountRef.current = messages.length;
  }, [messages.length]);

  // ── Scroll to bottom on initial load ────────────────────────────────
  useEffect(() => {
    if (!loading && messages.length > 0) {
      const timer = setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: "auto" });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [loading, messages.length]);

  // ── Clear thinking indicator when AI responds ─────────────────────
  /* eslint-disable react-hooks/set-state-in-effect -- reacting to external message arrival */
  useEffect(() => {
    if (sending && messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.role === "assistant") {
        setStreamStatus(null);
        setStreamDetail("");
        setSending(false);
      }
    }
  }, [messages, sending]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // ── Send handler ──────────────────────────────────────────────────
  const handleSend = useCallback(
    (content: string, attachments?: MessageAttachment[]) => {
      setSending(true);
      setStreamStatus("thinking");
      sendMessage.mutate({ content, attachments });
    },
    [sendMessage],
  );

  // ── Title save handler ──────────────────────────────────────────────
  const handleTitleSave = useCallback((newTitle: string) => {
    setThreadTitle(newTitle);
  }, []);

  // ── Thread metadata ─────────────────────────────────────────────────
  const threadType = currentThread?.type || "freeform";
  const messageCount = messages.length;
  const lastUpdated = currentThread?.updatedAt
    ? formatRelativeTime(currentThread.updatedAt)
    : "";

  // ── Build message elements with date separators ─────────────────────
  const messageElements = useMemo(() => {
    const elements: React.ReactNode[] = [];
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const prev = i > 0 ? messages[i - 1] : null;

      // Date separator
      if (!prev || !isSameDay(prev.createdAt, msg.createdAt)) {
        const label = formatDateSeparator(msg.createdAt);
        if (label) {
          elements.push(
            <div
              key={`sep-${msg.id}`}
              className="flex items-center gap-3 px-4 py-3"
            >
              <div className="flex-1 h-px bg-border/40" />
              <span className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider">
                {label}
              </span>
              <div className="flex-1 h-px bg-border/40" />
            </div>,
          );
        }
      }

      elements.push(
        <EnhancedMessage
          key={msg.id}
          message={msg}
          threadId={threadId}
          onSendMessage={(content) => handleSend(content)}
        />,
      );
    }
    return elements;
  }, [messages, threadId, handleSend]);

  // ═════════════════════════════════════════════════════════════════════
  // RENDER
  // ═════════════════════════════════════════════════════════════════════

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* ── Breadcrumb ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 text-sm text-muted-foreground px-6 pt-3 pb-1">
        <Link href="/chat" className="hover:text-foreground transition-colors">
          Threads
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-foreground truncate max-w-[300px]">
          {threadTitle || "Thread"}
        </span>
      </div>

      {/* ── Header Bar ─────────────────────────────────────────────── */}
      {threadsLoading || !currentThread ? (
        <HeaderSkeleton />
      ) : (
        <div className="flex items-center gap-3 border-b border-border/50 bg-card/50 backdrop-blur-sm px-6 py-3">
          {/* Title */}
          <EditableTitle title={threadTitle} onSave={handleTitleSave} />

          {/* Thread type badge */}
          <ThreadTypeBadge type={threadType} />

          <div className="flex-1" />

          {/* Model selector */}
          <ModelSelector
            value={threadModel}
            onChange={setThreadModel}
            variant="compact"
          />

          {/* Open in Terminal */}
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("fennec:open-terminal", {
                  detail: { threadId, title: threadTitle },
                }),
              );
            }}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Terminal</span>
          </Button>

          {/* Metadata */}
          <div className="flex items-center gap-4 text-xs text-muted-foreground/60">
            <div className="flex items-center gap-1.5">
              <Hash className="h-3 w-3" />
              <span>{messageCount} messages</span>
            </div>
            {lastUpdated && (
              <div className="flex items-center gap-1.5">
                <Clock className="h-3 w-3" />
                <span>{lastUpdated}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Scrollable Message Area ────────────────────────────────── */}
      {loading ? (
        <MessagesSkeleton />
      ) : (
        <div
          ref={scrollContainerRef}
          className="flex flex-1 flex-col overflow-y-auto scroll-smooth"
        >
          {/* Thread context bar */}
          {currentWorkspace && (
            <ThreadContextBar
              workspaceName={currentWorkspace.name}
              threadType={threadType}
            />
          )}

          {/* Meeting notes banner (only for meeting_notes threads) */}
          {threadType === "meeting_notes" && <MeetingNotesBanner />}

          {/* Empty state */}
          {messages.length === 0 && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center px-4 animate-fade-in">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/60 border border-border/50">
                {(() => {
                  const Icon = THREAD_TYPE_CONFIG[threadType].icon;
                  return (
                    <Icon
                      className={cn(
                        "h-6 w-6",
                        THREAD_TYPE_CONFIG[threadType].color,
                      )}
                    />
                  );
                })()}
              </div>
              <div>
                <p className="text-base font-semibold tracking-tight">
                  Start your{" "}
                  {THREAD_TYPE_CONFIG[threadType].label.toLowerCase()} thread
                </p>
                <p className="text-sm text-muted-foreground/60 mt-1 max-w-xs leading-relaxed">
                  {threadType === "meeting_notes"
                    ? "Paste your meeting notes to extract action items and decisions."
                    : threadType === "brainstorm"
                      ? "Share your ideas and explore possibilities."
                      : threadType === "planning"
                        ? "Outline goals, scope, and implementation plans."
                        : threadType === "debug"
                          ? "Describe the bug and let's investigate together."
                          : "Ask Fennec anything."}
                </p>
              </div>
            </div>
          )}

          {/* Messages */}
          {messages.length > 0 && (
            <div className="mx-auto flex w-full max-w-3xl flex-col py-4">
              {messageElements}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
      )}

      {/* ── Thinking Indicator ─────────────────────────────────────── */}
      {streamStatus && (
        <div className="mx-auto w-full max-w-3xl">
          <ThinkingIndicator status={streamStatus} detail={streamDetail} />
        </div>
      )}

      {/* ── Message Input ──────────────────────────────────────────── */}
      <MessageInput onSend={handleSend} disabled={sending} showQuickActions />
    </div>
  );
}

// ─── Date helpers ─────────────────────────────────────────────────────────

function formatDateSeparator(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const msgDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = today.getTime() - msgDate.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function isSameDay(a: string, b: string): boolean {
  try {
    const da = new Date(a);
    const db = new Date(b);
    return (
      da.getFullYear() === db.getFullYear() &&
      da.getMonth() === db.getMonth() &&
      da.getDate() === db.getDate()
    );
  } catch {
    return true;
  }
}
