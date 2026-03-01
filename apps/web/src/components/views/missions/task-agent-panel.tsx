"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import type { ExecutionStatus } from "@/lib/types";
import { Badge, Button, SlidePanel, StatusDot } from "@/components/ui";
import { AgentStream } from "./agent-stream";
import { TaskStatusBadge } from "./activity-indicators";

/* ─── Types ───────────────────────────────────────────── */

interface TaskAgentPanelProps {
  taskId: string;
  taskTitle: string;
  onClose: () => void;
  className?: string;
}

/* ─── TaskAgentPanel ──────────────────────────────────── */

export function TaskAgentPanel({ taskId, taskTitle, onClose }: TaskAgentPanelProps) {
  const [execStatus, setExecStatus] = useState<ExecutionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const status = await api.tasks.getExecutionStatus(taskId);
      setExecStatus(status);
      setError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch status";
      // 404 means no execution — that is not an error, just no active execution
      if (msg.includes("404")) {
        setExecStatus(null);
        setError(null);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void fetchStatus();

    // Poll for status updates every 5 seconds while panel is open
    const interval = setInterval(() => {
      void fetchStatus();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleSend = async () => {
    if (!message.trim()) return;
    setSending(true);
    try {
      await api.tasks.sendToAgent(taskId, message.trim());
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const isActive = execStatus?.status === "running" || execStatus?.status === "spawning_agent";
  const elapsed = execStatus?.startedAt ? formatElapsed(execStatus.startedAt) : null;

  return (
    <SlidePanel open title={taskTitle} onClose={onClose} width="w-[560px]">
      <div className="flex flex-col h-full">
        {/* Status header */}
        <div className="border-b border-border-subtle px-5 py-3">
          {loading ? (
            <div className="flex items-center gap-2">
              <div className="h-4 w-24 rounded bg-bg-sunken animate-pulse" />
            </div>
          ) : error ? (
            <div className="rounded-lg border border-fennec-red-700/30 bg-fennec-red-900/20 px-3 py-2">
              <p className="text-xs text-fennec-red-300">{error}</p>
            </div>
          ) : execStatus ? (
            <div className="flex items-center gap-3">
              <StatusDot
                status={isActive ? "active" : execStatus.status === "completed" ? "completed" : "errored"}
                pulse={isActive}
              />
              <TaskStatusBadge status={execStatus.status} />
              {elapsed && (
                <span className="font-mono text-xs text-text-muted tabular-nums">{elapsed}</span>
              )}
              {execStatus.sessionId && (
                <Badge variant="muted" size="sm">
                  {execStatus.sessionId.slice(0, 8)}
                </Badge>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <StatusDot status="pending" />
              <span className="text-sm text-text-muted/60">No execution started</span>
            </div>
          )}
        </div>

        {/* Agent stream or completion state */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {execStatus && isActive ? (
            <AgentStream taskId={taskId} sessionId={execStatus.sessionId} />
          ) : execStatus ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <StatusDot
                status={execStatus.status === "completed" ? "completed" : "errored"}
                size="md"
              />
              <p className="text-sm font-medium text-text-secondary">
                {execStatus.status === "completed"
                  ? "Task completed"
                  : execStatus.status === "failed"
                    ? "Task failed"
                    : `Task ${execStatus.status}`}
              </p>
              {elapsed && (
                <span className="font-mono text-xs text-text-muted/50">Duration: {elapsed}</span>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <p className="text-sm text-text-muted/40">No active execution for this task</p>
            </div>
          )}
        </div>

        {/* Message input — only shown when agent is active */}
        {isActive && execStatus?.sessionId && (
          <div className="border-t border-border-subtle px-5 py-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Send message to agent..."
                disabled={sending}
                className="flex-1 rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 focus:border-teal-500/50 focus:outline-none disabled:opacity-50"
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleSend()}
                disabled={sending || !message.trim()}
              >
                {sending ? "..." : "Send"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </SlidePanel>
  );
}

/* ─── Helpers ─────────────────────────────────────────── */

function formatElapsed(startedAt: string): string {
  const start = new Date(startedAt).getTime();
  const diff = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}
