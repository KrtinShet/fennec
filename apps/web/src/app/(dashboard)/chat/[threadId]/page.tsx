"use client";

import { useState, useEffect, useCallback, useRef, useMemo, use } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  useGetMessages,
  useGetThreads,
  useSendMessage,
  useGetThread,
  useCompleteThread,
} from "@/api/thread";
import { useGetWorkspaces } from "@/api/workspace";
import { useProject } from "@/contexts/project-context";
import { ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useThreadStream } from "@/hooks/use-thread-stream";
import { StreamingMessages } from "@/components/chat/streaming-message";
import { SplitPanelLayout } from "@/components/thread/split-panel-layout";
import { ThreadHeader } from "@/components/thread/thread-header";
import { TerminalSidePanel } from "@/components/thread/terminal-side-panel";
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

// ─── Helpers ──────────────────────────────────────────────────────────────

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

// ─── Loading skeleton for the message area ────────────────────────────────

function MessagesSkeleton() {
  return (
    <div className="mx-auto max-w-[48rem] flex flex-col gap-6 p-6 flex-1">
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
          <div className="px-4 py-2 animate-slide-in-left">
            <div className="min-w-0">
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
          <div className="px-4 py-2 animate-slide-in-left">
            <div className="min-w-0">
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
          <div className="px-4 py-2 animate-slide-in-left">
            <div className="min-w-0">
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
          <div className="px-4 py-2 animate-slide-in-left">
            <div className="min-w-0">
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
          <div className="px-4 py-2 animate-slide-in-left">
            <div className="min-w-0">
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
          <div className="px-4 py-2 animate-slide-in-left">
            <div className="min-w-0">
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
          <div className="px-4 py-2 animate-slide-in-left">
            <div className="min-w-0">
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
          <div className="px-4 py-2 animate-slide-in-left">
            <div className="min-w-0">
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
  const { thread: threadDetail } = useGetThread(threadId);
  const { messages, messagesLoading } = useGetMessages(threadId);
  const sendMessage = useSendMessage(threadId);
  const completeThread = useCompleteThread();

  // ── Thread streaming (real-time agent output) ─────────────────────
  const { streamingMessages, threadStatus, connectionStatus, isStreaming } =
    useThreadStream(threadId);

  // ── Resolve the current thread ───────────────────────────────────
  const currentThread = useMemo(() => {
    return threads.find((t) => t.id === threadId) || null;
  }, [threads, threadId]);

  // ── Local state ─────────────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [streamStatus, setStreamStatus] = useState<string | null>(null);
  const [streamDetail, setStreamDetail] = useState<string>("");
  const [threadTitle, setThreadTitle] = useState("");
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const [userScrolledUp, setUserScrolledUp] = useState(false);
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(
    null,
  );
  const [terminalOpen, setTerminalOpen] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef(0);

  // ── Sync loading state with messages ───────────────────────────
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

  // ── Scroll event listener to detect user scrolling up ────────────────
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const handleScroll = () => {
      const threshold = 150;
      const isNearBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight <
        threshold;
      if (isNearBottom) {
        setUserScrolledUp(false);
        setHasNewMessages(false);
      } else {
        setUserScrolledUp(true);
      }
    };
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [loading]);

  // ── Auto-scroll to bottom on new messages ───────────────────────────
  /* eslint-disable react-hooks/set-state-in-effect -- notification flag synced from scroll/message state */
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    if (userScrolledUp) {
      if (messages.length > prevMessageCountRef.current) {
        setHasNewMessages(true);
      }
      prevMessageCountRef.current = messages.length;
      return;
    }
    const threshold = 150;
    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <
      threshold;
    if (isNearBottom || messages.length > prevMessageCountRef.current) {
      requestAnimationFrame(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      });
    }
    prevMessageCountRef.current = messages.length;
  }, [messages.length, userScrolledUp]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !isStreaming) return;
    if (userScrolledUp) {
      setHasNewMessages(true);
      return;
    }
    const threshold = 150;
    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <
      threshold;
    if (isNearBottom) {
      requestAnimationFrame(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      });
    }
  }, [streamingMessages.length, isStreaming, userScrolledUp]);
  /* eslint-enable react-hooks/set-state-in-effect */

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

  // ── Clear pending user message once it appears in the real list ────
  useEffect(() => {
    if (pendingUserMessage && messages.length > 0) {
      for (
        let i = messages.length - 1;
        i >= Math.max(0, messages.length - 3);
        i--
      ) {
        if (
          messages[i].role === "user" &&
          messages[i].content === pendingUserMessage
        ) {
          setPendingUserMessage(null);
          break;
        }
      }
    }
  }, [messages, pendingUserMessage]);

  // ── Clear thinking indicator when streaming starts ─────────────────
  useEffect(() => {
    if (isStreaming) {
      setStreamStatus(null);
      setStreamDetail("");
      setSending(false);
      setPendingUserMessage(null);
    }
  }, [isStreaming]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // ── Send handler ──────────────────────────────────────────────────
  const handleSend = useCallback(
    (content: string, _attachments?: MessageAttachment[]) => {
      setPendingUserMessage(content);
      setSending(true);
      setStreamStatus("thinking");
      sendMessage.mutate({ content });
      requestAnimationFrame(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      });
    },
    [sendMessage],
  );

  // ── Title save handler ──────────────────────────────────────────────
  const handleTitleSave = useCallback((newTitle: string) => {
    setThreadTitle(newTitle);
  }, []);

  // ── Thread metadata ─────────────────────────────────────────────────
  const threadType = currentThread?.type || "freeform";

  // ── Sandbox info from thread detail ────────────────────────────────
  const sandboxId =
    (threadDetail as unknown as { sandboxId?: string })?.sandboxId ?? null;
  const sandboxProvider =
    (threadDetail as unknown as { sandboxProvider?: string })
      ?.sandboxProvider ?? null;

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

  // ── Toggle terminal ───────────────────────────────────────────────
  const handleToggleTerminal = useCallback(() => {
    setTerminalOpen((prev) => !prev);
  }, []);

  // ── Mark complete ──────────────────────────────────────────────────
  const handleMarkComplete = useCallback(() => {
    completeThread.mutate(threadId);
  }, [completeThread, threadId]);

  // ── Stop agent ─────────────────────────────────────────────────────
  const handleStop = useCallback(async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
      await fetch(`${apiUrl}/api/thread-queue/stop`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ threadId, threadChatId: threadId }),
      });
    } catch {
      // stop failure is non-fatal
    }
  }, [threadId]);

  // ── Git info from thread detail ────────────────────────────────────
  const gitInfo = useMemo(() => {
    const detail = threadDetail as unknown as {
      branch?: string;
      commitHash?: string;
      commitMessage?: string;
      repositoryUrl?: string;
    };
    if (!detail?.branch) return null;
    return {
      branch: detail.branch,
      commitHash: detail.commitHash,
      commitMessage: detail.commitMessage,
      repoUrl: detail.repositoryUrl,
    };
  }, [threadDetail]);

  // ── Model info from thread detail ──────────────────────────────────
  const modelInfo = useMemo(() => {
    if (!currentThread?.agentModel) return null;
    return { name: currentThread.agentModel };
  }, [currentThread?.agentModel]);

  // ═════════════════════════════════════════════════════════════════════
  // RENDER — Left panel: chat messages + input
  // ═════════════════════════════════════════════════════════════════════

  const chatPanel = (
    <div className="flex h-full flex-col">
      {/* ── Scrollable Message Area ────────────────────────────────── */}
      {loading ? (
        <MessagesSkeleton />
      ) : (
        <div
          ref={scrollContainerRef}
          className="flex flex-1 flex-col overflow-y-auto scroll-smooth"
        >
          {/* Empty state */}
          {messages.length === 0 && !pendingUserMessage && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center px-4 animate-fade-in">
              <p className="text-base font-semibold tracking-tight">
                How can I help?
              </p>
              <p className="text-sm text-muted-foreground/60 max-w-sm leading-relaxed">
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
          )}

          {/* Messages */}
          {(messages.length > 0 || pendingUserMessage) && (
            <div className="mx-auto flex w-full max-w-[48rem] flex-col py-4">
              {messageElements}

              {/* Optimistic pending user message */}
              {pendingUserMessage && (
                <div className="flex justify-end px-4 py-1 animate-slide-in-right">
                  <div className="max-w-[80%]">
                    <div className="rounded-2xl bg-primary px-4 py-2.5">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap text-primary-foreground">
                        {pendingUserMessage}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Live streaming messages from agent */}
              {isStreaming && (
                <div className="px-4 py-2 animate-fade-in">
                  <StreamingMessages messages={streamingMessages} />
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>
      )}

      {/* ── Thinking Indicator ─────────────────────────────────────── */}
      {(streamStatus || threadStatus === "booting") && (
        <div className="mx-auto w-full max-w-[48rem]">
          <ThinkingIndicator
            status={
              streamStatus ||
              (threadStatus === "booting" ? "booting" : "thinking")
            }
            detail={
              streamDetail ||
              (threadStatus === "booting" ? "Setting up environment..." : "")
            }
          />
        </div>
      )}

      {/* ── New messages floating button ────────────────────────── */}
      {hasNewMessages && (
        <button
          onClick={() => {
            bottomRef.current?.scrollIntoView({ behavior: "smooth" });
            setHasNewMessages(false);
            setUserScrolledUp(false);
          }}
          className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-full bg-[#FF6B2B] px-4 py-2 text-xs font-medium text-white shadow-lg hover:bg-[#FF6B2B]/90 transition-all animate-slide-in-bottom"
        >
          <ArrowDown className="h-3 w-3" />
          New messages
        </button>
      )}

      {/* ── Message Input ──────────────────────────────────────────── */}
      <MessageInput
        onSend={handleSend}
        disabled={
          sending ||
          (threadStatus !== "idle" && threadStatus !== "awaiting_input")
        }
      />
    </div>
  );

  // ═════════════════════════════════════════════════════════════════════
  // RENDER — Right panel: terminal
  // ═════════════════════════════════════════════════════════════════════

  const terminalPanel = (
    <TerminalSidePanel
      threadId={threadId}
      sandboxId={sandboxId}
      sandboxProvider={sandboxProvider}
      onClose={handleToggleTerminal}
    />
  );

  // ═════════════════════════════════════════════════════════════════════
  // RENDER — Full page
  // ═════════════════════════════════════════════════════════════════════

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* ── Thread Header ─────────────────────────────────────────── */}
      {threadsLoading || !currentThread ? (
        <div className="flex items-center gap-4 border-b border-border/50 bg-card/50 backdrop-blur-sm px-6 py-3.5">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <div className="flex-1" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
      ) : (
        <ThreadHeader
          threadId={threadId}
          title={threadTitle}
          onTitleSave={handleTitleSave}
          threadStatus={threadStatus}
          connectionStatus={connectionStatus}
          gitInfo={gitInfo}
          modelInfo={modelInfo}
          agentType={currentThread.agentType}
          onToggleTerminal={handleToggleTerminal}
          terminalOpen={terminalOpen}
          onStop={handleStop}
          onMarkComplete={handleMarkComplete}
        />
      )}

      {/* ── Split Panel: Chat + Terminal ───────────────────────────── */}
      <SplitPanelLayout
        leftPanel={chatPanel}
        rightPanel={terminalPanel}
        rightPanelCollapsed={!terminalOpen}
        onCollapsedChange={(collapsed) => setTerminalOpen(!collapsed)}
        className="flex-1"
      />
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
