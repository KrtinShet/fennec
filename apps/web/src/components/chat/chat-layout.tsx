"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useChatMessages, useChatThread, useProject } from "@/hooks/use-queries";
import { useChatStream } from "@/hooks/use-chat-stream";
import type { ChatMessage, ChatThread, ComplexityLevel, AgentStatus } from "@/lib/types";
import { parseEntityCreation } from "./tools/entity-card";
import { ComplexityBadge } from "./complexity-badge";
import { AgentStatusIndicator } from "./agent-status-indicator";
import { ExecutionBanner } from "./execution-banner";
import { ThreadSidebar } from "./thread-sidebar";
import { MessageArea } from "./message-area";
import { ChatInput } from "./chat-input";
import { usePermissions } from "@/hooks/use-auth";

interface ChatLayoutProps {
  projectId?: string;
  threadId?: string;
  initialMessage?: string;
}

const STUCK_POLL_INTERVAL = 10_000; // Poll agent status every 10s

export function ChatLayout({ projectId, threadId, initialMessage }: ChatLayoutProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: project } = useProject(projectId ?? "");
  const { allowed: canChat, reason: chatReason } = usePermissions("developer");

  const { data: thread } = useChatThread(threadId ?? "");
  const { data: persistedMessages } = useChatMessages(threadId ?? "");
  const { isStreaming, streamingMessages, executionInfo, error: streamError, startStream, stopStream } = useChatStream();
  const [agentStatus, setAgentStatus] = useState<AgentStatus | null>(null);
  const [stuckWarning, setStuckWarning] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Poll agent status while streaming
  useEffect(() => {
    if (!isStreaming || !threadId) {
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = null;
      setAgentStatus(null);
      setStuckWarning(false);
      return;
    }

    const poll = async () => {
      try {
        const status = await api.chat.agentStatus(threadId);
        if (status.active) {
          setAgentStatus(status as unknown as AgentStatus);
          setStuckWarning(status.state === "stuck");
        } else {
          setAgentStatus(null);
        }
      } catch {
        // Agent not available
      }
    };

    void poll();
    pollRef.current = setInterval(() => void poll(), STUCK_POLL_INTERVAL);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isStreaming, threadId]);

  // Merge persisted messages with streaming messages
  const allMessages: ChatMessage[] = useMemo(() => {
    const base = persistedMessages ?? [];
    if (streamingMessages.length === 0) return base;
    return [
      ...base,
      ...streamingMessages.map((m) => ({
        ...m,
        threadId: threadId ?? "",
      })),
    ];
  }, [persistedMessages, streamingMessages, threadId]);

  const handleThreadSelect = useCallback(
    (id: string) => {
      if (projectId) {
        router.push(`/projects/${projectId}/chat/${id}`);
      } else {
        router.push(`/chat/${id}`);
      }
    },
    [router, projectId],
  );

  // Create a new thread and send the first message
  const createAndSend = useMutation({
    mutationFn: async (content: string) => {
      // Auto-title from first message
      const title = content.length > 50 ? content.slice(0, 50) + "..." : content;
      const newThread = await api.chat.threads.create({ title, projectId });

      // Save the user message
      await api.chat.messages.create(newThread.id, { role: "user", content });

      // Auto-classify complexity (fire-and-forget)
      void api.chat.classify(newThread.id, content).catch(() => {});

      return newThread;
    },
    onSuccess: (newThread: ChatThread) => {
      void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
      // Navigate to new thread
      if (projectId) {
        router.push(`/projects/${projectId}/chat/${newThread.id}`);
      } else {
        router.push(`/chat/${newThread.id}`);
      }

      // Spawn agent and start streaming
      void spawnAndStream(newThread.id);
    },
  });

  // Resolve workspace path from project context, fall back to home dir
  const workspacePath = project?.repoPath ?? process.env.HOME ?? "/tmp";

  // Spawn agent for a thread (optionally with task context)
  const spawnAndStream = useCallback(async (tId: string, opts?: { taskId?: string; taskTitle?: string }) => {
    try {
      await api.chat.spawn(tId, workspacePath, opts);
      startStream(tId);
    } catch {
      // Agent might not be available — still works for message history
    }
  }, [startStream, workspacePath]);

  // Send message to existing thread — daemon auto-respawns agent
  const sendToThread = useMutation({
    mutationFn: async (content: string) => {
      if (!threadId) return;

      // Stop any existing stream — agent will be killed and respawned server-side
      stopStream();

      // Invalidate messages so we see the new user message
      void queryClient.invalidateQueries({ queryKey: ["chat", "messages", threadId] });

      // Send to daemon — this saves message, kills old agent, respawns new one
      await api.chat.send(threadId, content, workspacePath);

      // Start streaming from the newly spawned agent
      startStream(threadId);
    },
  });

  const handleSend = useCallback(
    (content: string) => {
      if (!threadId) {
        // No thread selected — create new thread
        createAndSend.mutate(content);
      } else {
        sendToThread.mutate(content);
      }
    },
    [threadId, createAndSend, sendToThread],
  );

  const handleCancel = useCallback(async () => {
    if (threadId) {
      // Kill the agent server-side
      try {
        await api.chat.killAgent(threadId);
      } catch {
        // Agent might already be gone
      }
    }
    stopStream();
    // Invalidate to get final state from server
    if (threadId) {
      void queryClient.invalidateQueries({ queryKey: ["chat", "messages", threadId] });
    }
  }, [stopStream, queryClient, threadId]);

  // Restart execution agent
  const handleRestart = useCallback(() => {
    if (!threadId || !executionInfo) return;
    void spawnAndStream(threadId, {
      taskId: executionInfo.taskId,
      taskTitle: executionInfo.taskTitle,
    });
  }, [threadId, executionInfo, spawnAndStream]);

  // Handle stuck agent actions
  const handleNudge = useCallback(async () => {
    if (!threadId) return;
    try {
      await api.chat.send(threadId, "Please continue with the task. If you're stuck, summarize what's blocking you.");
      setStuckWarning(false);
    } catch {
      // Agent might not be running
    }
  }, [threadId]);

  const isSending = createAndSend.isPending || sendToThread.isPending;

  // Track entities created from this conversation
  const createdEntities = useMemo(() => {
    const entities: Array<{ type: "idea" | "proposal" | "task"; title: string; id: string }> = [];
    for (const msg of allMessages) {
      if (msg.role === "tool_result" && msg.toolName) {
        const entity = parseEntityCreation(msg.toolName, msg.content);
        if (entity) {
          entities.push({ type: entity.entityType, title: entity.title, id: entity.entityId });
        }
      }
    }
    return entities;
  }, [allMessages]);

  return (
    <div className="flex h-full overflow-hidden">
      <ThreadSidebar
        projectId={projectId}
        activeThreadId={threadId}
        onThreadSelect={handleThreadSelect}
      />

      <div className="flex flex-1 flex-col overflow-hidden bg-bg-page">
        {/* Thread title header */}
        {threadId && thread && (
          <ThreadHeader
            thread={thread}
            createdEntities={createdEntities}
            agentStatus={agentStatus}
          />
        )}

        {/* Execution banner */}
        {executionInfo && (
          <ExecutionBanner
            execution={executionInfo}
            onKill={executionInfo.state === "running" ? handleCancel : undefined}
            onRestart={executionInfo.state === "completed" ? handleRestart : undefined}
          />
        )}

        {/* Stuck warning */}
        {stuckWarning && (
          <div className="flex items-center gap-3 border-b border-amber-500/20 bg-amber-900/10 px-4 py-2 text-xs">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-amber-400">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span className="text-amber-300">Agent appears stuck (no output for 5+ min)</span>
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={handleNudge}
                className="rounded border border-amber-500/30 px-2 py-0.5 text-[10px] font-medium text-amber-400 hover:bg-amber-500/10 transition-colors"
              >
                Send nudge
              </button>
              <button
                onClick={handleCancel}
                className="rounded border border-fennec-red-500/30 px-2 py-0.5 text-[10px] font-medium text-fennec-red-400 hover:bg-fennec-red-500/10 transition-colors"
              >
                Kill and retry
              </button>
              <button
                onClick={() => setStuckWarning(false)}
                className="rounded px-2 py-0.5 text-[10px] text-text-muted hover:text-text-secondary transition-colors"
              >
                Wait longer
              </button>
            </div>
          </div>
        )}

        {/* Stream error banner */}
        {streamError && (
          <div className="border-b border-fennec-red-700/30 bg-fennec-red-900/20 px-4 py-2 text-xs text-fennec-red-300">
            {streamError}
          </div>
        )}

        <MessageArea
          threadId={threadId ?? null}
          messages={allMessages.length > 0 ? allMessages : undefined}
          isExecution={!!executionInfo}
        />

        <ChatInput
          onSend={handleSend}
          onCancel={isStreaming ? handleCancel : undefined}
          disabled={isSending || !canChat}
          isStreaming={isStreaming}
          initialMessage={initialMessage}
          placeholder={!canChat ? (chatReason ?? "Requires developer role") : undefined}
        />
      </div>
    </div>
  );
}

/* ─── Thread Header with inline rename + mode toggle + agent status ─── */

function ThreadHeader({ thread, createdEntities = [], agentStatus }: {
  thread: ChatThread;
  createdEntities?: Array<{ type: "idea" | "proposal" | "task"; title: string; id: string }>;
  agentStatus?: AgentStatus | null;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(thread.title);
  const [showModeConfirm, setShowModeConfirm] = useState(false);

  const rename = useMutation({
    mutationFn: (newTitle: string) => api.chat.threads.update(thread.id, { title: newTitle }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
      setEditing(false);
    },
  });

  const toggleMode = useMutation({
    mutationFn: (mode: "planning" | "execution") =>
      api.chat.threads.update(thread.id, { mode }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
      void queryClient.invalidateQueries({ queryKey: ["chat", "thread"] });
      setShowModeConfirm(false);
    },
  });

  const handleSubmit = useCallback(() => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== thread.title) {
      rename.mutate(trimmed);
    } else {
      setTitle(thread.title);
      setEditing(false);
    }
  }, [title, thread.title, rename]);

  const handleModeClick = useCallback(() => {
    const currentMode = thread.mode ?? "planning";
    if (currentMode === "planning") {
      // Switching to execution requires confirmation
      setShowModeConfirm(true);
    } else {
      // Switching back to planning is safe
      toggleMode.mutate("planning");
    }
  }, [thread.mode, toggleMode]);

  const isPlanning = (thread.mode ?? "planning") === "planning";
  const complexity = thread.metadata?.["complexity"] as ComplexityLevel | undefined;

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-2">
        {editing ? (
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleSubmit}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSubmit();
              if (e.key === "Escape") { setTitle(thread.title); setEditing(false); }
            }}
            className="flex-1 rounded bg-bg-surface px-2 py-1 text-sm text-text-primary outline-none border border-teal-500/30 focus:border-teal-500/60"
          />
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="flex-1 truncate text-left text-sm font-medium text-text-primary hover:text-text-primary transition-colors"
            title="Click to rename"
          >
            {thread.title}
          </button>
        )}

        {/* Agent status indicator */}
        {agentStatus && (
          <AgentStatusIndicator state={agentStatus.state} />
        )}

        {/* Mode toggle button */}
        <button
          onClick={handleModeClick}
          disabled={toggleMode.isPending}
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
            isPlanning
              ? "bg-teal-500/20 text-teal-300 hover:bg-teal-500/30"
              : "bg-fennec-red-500/20 text-fennec-red-300 hover:bg-fennec-red-500/30"
          }`}
          title={isPlanning ? "Planning mode — click to switch to Execution" : "Execution mode — click to switch to Planning"}
        >
          {isPlanning ? "Planning" : "Execution"}
        </button>

        {/* Plugin badges */}
        {(thread.agentPlugin || thread.runtimePlugin || thread.workspacePlugin) && (
          <div className="flex items-center gap-1">
            {thread.agentPlugin && (
              <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-medium text-teal-300" title={`Agent: ${thread.agentPlugin}`}>
                {thread.agentPlugin}
              </span>
            )}
            {thread.runtimePlugin && (
              <span className="rounded-full bg-text-secondary/10 px-2 py-0.5 text-[10px] font-medium text-text-secondary" title={`Runtime: ${thread.runtimePlugin}`}>
                {thread.runtimePlugin}
              </span>
            )}
            {thread.workspacePlugin && (
              <span className="rounded-full bg-text-secondary/10 px-2 py-0.5 text-[10px] font-medium text-text-secondary" title={`Workspace: ${thread.workspacePlugin}`}>
                {thread.workspacePlugin}
              </span>
            )}
          </div>
        )}

        {/* Complexity badge */}
        {complexity && (
          <ComplexityBadge
            threadId={thread.id}
            level={complexity}
            confidence={thread.metadata?.["complexityConfidence"] as number | undefined}
          />
        )}

        <svg
          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
          className="shrink-0 text-text-muted/40 cursor-pointer hover:text-text-secondary transition-colors"
          onClick={() => setEditing(true)}
        >
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
      </div>

      {/* Entity breadcrumb */}
      {createdEntities.length > 0 && (
        <div className="flex items-center gap-1.5 border-b border-border-subtle px-4 py-1.5 overflow-x-auto">
          <span className="shrink-0 text-[10px] text-text-muted">Created:</span>
          {createdEntities.map((entity) => {
            const colors = {
              idea: "bg-amber-500/15 text-amber-300",
              proposal: "bg-violet-500/15 text-violet-300",
              task: "bg-teal-500/15 text-teal-300",
            };
            return (
              <span
                key={entity.id}
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${colors[entity.type]}`}
                title={`${entity.type}: ${entity.title}`}
              >
                {entity.type}: {entity.title.length > 30 ? entity.title.slice(0, 30) + "..." : entity.title}
              </span>
            );
          })}
        </div>
      )}

      {/* Execution mode confirmation dialog */}
      {showModeConfirm && (
        <div className="border-b border-fennec-red-700/30 bg-fennec-red-900/20 px-4 py-3">
          <p className="text-xs text-fennec-red-200 mb-2">
            This will allow the AI to create tasks and modify code. Proceed?
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleMode.mutate("execution")}
              disabled={toggleMode.isPending}
              className="rounded bg-fennec-red-600/80 px-3 py-1 text-xs font-medium text-white hover:bg-fennec-red-600 transition-colors"
            >
              Switch to Execution
            </button>
            <button
              onClick={() => setShowModeConfirm(false)}
              className="rounded px-3 py-1 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
