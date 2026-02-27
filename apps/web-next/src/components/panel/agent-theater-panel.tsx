"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAgents } from "@/hooks/use-queries";
import { useExecutionStream } from "@/hooks/use-execution-stream";
import { useDaemonEvents } from "@/hooks/use-daemon-events";
import { usePanelState } from "@/hooks/use-panel";
import { Button, Badge, CollapsibleBlock, StatusDot } from "@/components/ui";
import type { DaemonEvent, ExecutionStage, ParsedMessage } from "@/lib/types";

/* ─── Helpers ─────────────────────────────────────────────── */

function truncateId(id: string, len = 8): string {
  return id.length > len ? `${id.slice(0, len)}...` : id;
}

function formatElapsed(startedAt: number | undefined): string {
  if (!startedAt) return "--";
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function agentStatusToDot(status: string | undefined): "active" | "idle" | "stuck" | "pending" | "default" {
  switch (status) {
    case "running": return "active";
    case "idle": return "idle";
    case "stuck": return "stuck";
    case "pending": return "pending";
    default: return "default";
  }
}

const STAGE_LABELS: Record<string, string> = {
  queued: "Queued",
  creating_workspace: "Creating Workspace",
  building_context: "Building Context",
  spawning_agent: "Spawning Agent",
  running: "Running",
  verifying: "Verifying",
  committing: "Committing",
  creating_pr: "Creating PR",
  completed: "Completed",
  failed: "Failed",
};

const STAGE_COLORS: Record<string, string> = {
  queued: "bg-cream-500/20 text-cream-400",
  creating_workspace: "bg-indigo-500/20 text-indigo-300",
  building_context: "bg-indigo-500/20 text-indigo-300",
  spawning_agent: "bg-yellow-500/20 text-yellow-300",
  running: "bg-teal-500/20 text-teal-300",
  verifying: "bg-purple-500/20 text-purple-300",
  committing: "bg-purple-500/20 text-purple-300",
  creating_pr: "bg-purple-500/20 text-purple-300",
  completed: "bg-teal-500/20 text-teal-300",
  failed: "bg-fennec-red-500/20 text-fennec-red-300",
};

/* ─── EventBus fallback types (for sessionId-only mode) ── */

interface EventLogEntry {
  id: number;
  type: string;
  message: string;
  ts: number;
  variant: "info" | "warning" | "success" | "error";
}

let entryIdCounter = 0;

function eventToLogEntry(event: DaemonEvent): EventLogEntry | null {
  const data = event.data;
  const type = event.event;

  switch (type) {
    case "task.executing":
      return {
        id: ++entryIdCounter,
        type,
        message: typeof data["stage"] === "string" ? data["stage"] : "Executing...",
        ts: event.ts,
        variant: "info",
      };
    case "agent.spawned":
      return { id: ++entryIdCounter, type, message: "Agent spawned", ts: event.ts, variant: "info" };
    case "agent.stuck":
      return {
        id: ++entryIdCounter,
        type,
        message: typeof data["reason"] === "string" ? data["reason"] : "Agent appears stuck",
        ts: event.ts,
        variant: "warning",
      };
    case "task.retrying":
      return {
        id: ++entryIdCounter,
        type,
        message: `Retrying (attempt ${String(data["attempt"] ?? "?")})`,
        ts: event.ts,
        variant: "warning",
      };
    case "agent.completed":
      return { id: ++entryIdCounter, type, message: "Agent completed", ts: event.ts, variant: "success" };
    case "task.completed":
      return {
        id: ++entryIdCounter,
        type,
        message: `Task completed${data["prUrl"] ? ` — PR: ${String(data["prUrl"])}` : ""}`,
        ts: event.ts,
        variant: "success",
      };
    case "task.failed":
      return {
        id: ++entryIdCounter,
        type,
        message: typeof data["error"] === "string" ? data["error"] : "Task failed",
        ts: event.ts,
        variant: "error",
      };
    default:
      return null;
  }
}

const LOG_VARIANT_STYLES: Record<EventLogEntry["variant"], string> = {
  info: "text-cream-400",
  warning: "text-yellow-400",
  success: "text-teal-400",
  error: "text-fennec-red-400",
};

const LOG_VARIANT_DOT: Record<EventLogEntry["variant"], string> = {
  info: "bg-cream-500/40",
  warning: "bg-yellow-400",
  success: "bg-teal-400",
  error: "bg-fennec-red-400",
};

/* ─── Message Renderers ───────────────────────────────────── */

function AssistantMessage({ msg }: { msg: ParsedMessage }) {
  return (
    <div className="rounded-lg bg-charcoal-300/60 px-3 py-2.5">
      <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-cream-200">
        {msg.content}
      </pre>
    </div>
  );
}

function ToolUseMessage({ msg }: { msg: ParsedMessage }) {
  const preview = msg.filePath ?? msg.command ?? (msg.toolInput ? truncateInput(msg.toolInput) : "");

  return (
    <CollapsibleBlock
      title={preview}
      badge={
        <span className="shrink-0 rounded-md bg-teal-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-teal-400">
          {msg.toolName ?? "tool"}
        </span>
      }
      defaultOpen={false}
    >
      {msg.toolInput && (
        <pre className="whitespace-pre-wrap break-all font-mono text-[10px] leading-relaxed text-cream-500">
          {JSON.stringify(msg.toolInput, null, 2)}
        </pre>
      )}
    </CollapsibleBlock>
  );
}

function ToolResultMessage({ msg }: { msg: ParsedMessage }) {
  const content = msg.content;
  if (!content) return null;

  return (
    <CollapsibleBlock
      title="Result"
      badge={
        <span className="shrink-0 text-[9px] text-cream-500/40">
          {content.length > 200 ? `${Math.ceil(content.length / 1000)}k chars` : ""}
        </span>
      }
      defaultOpen={false}
      className="border-charcoal-50/10"
    >
      <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap break-all font-mono text-[10px] leading-relaxed text-cream-500/70">
        {content}
      </pre>
    </CollapsibleBlock>
  );
}

function SystemMessage({ msg }: { msg: ParsedMessage }) {
  return (
    <div className="flex items-center gap-1.5 px-1 py-0.5">
      <span className="h-1 w-1 shrink-0 rounded-full bg-cream-500/20" />
      <span className="text-[10px] text-cream-500/40">{msg.content}</span>
    </div>
  );
}

function truncateInput(input: Record<string, unknown>): string {
  const keys = Object.keys(input);
  if (keys.length === 0) return "";
  const first = keys[0]!;
  const val = String(input[first] ?? "");
  const trimmed = val.length > 60 ? val.slice(0, 60) + "..." : val;
  return `${first}: ${trimmed}`;
}

/* ─── Streaming View ──────────────────────────────────────── */

function StreamingView({
  messages,
  stage,
  isDone,
  streamError,
  isConnected,
}: {
  messages: ParsedMessage[];
  stage: ExecutionStage | null;
  isDone: boolean;
  streamError: string | null;
  isConnected: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Stage Badge */}
      {stage && (
        <div className="mb-2 flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${STAGE_COLORS[stage] ?? "bg-cream-500/20 text-cream-400"}`}
          >
            {!isDone && (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
            )}
            {STAGE_LABELS[stage] ?? stage}
          </span>
          {isConnected && !isDone && (
            <span className="text-[9px] text-cream-500/30">streaming</span>
          )}
        </div>
      )}

      {/* Stream Error */}
      {streamError && (
        <div className="mb-2 rounded-lg border border-fennec-red-500/20 bg-fennec-red-500/5 px-3 py-2 text-xs text-fennec-red-400">
          {streamError}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 rounded-lg border border-charcoal-50/20 bg-charcoal-400/50 p-2">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-[11px] text-cream-500/30">
              {isConnected ? "Waiting for agent output..." : "Connecting..."}
            </span>
          </div>
        ) : (
          <>
            {messages.map((msg, i) => {
              switch (msg.type) {
                case "assistant":
                  return <AssistantMessage key={i} msg={msg} />;
                case "tool_use":
                  return <ToolUseMessage key={i} msg={msg} />;
                case "tool_result":
                  return <ToolResultMessage key={i} msg={msg} />;
                case "system":
                  return <SystemMessage key={i} msg={msg} />;
                default:
                  return (
                    <div key={i} className="px-1 text-[10px] text-cream-500/40">
                      {msg.content}
                    </div>
                  );
              }
            })}
            <div ref={scrollRef} />
          </>
        )}
      </div>
    </div>
  );
}

/* ─── EventBus Fallback View ──────────────────────────────── */

function EventLogView({
  sessionId,
  agentTaskId,
}: {
  sessionId: string;
  agentTaskId: string | undefined;
}) {
  const [eventLog, setEventLog] = useState<EventLogEntry[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);

  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      const data = event.data;
      const matchesSession =
        data["sessionId"] === sessionId ||
        (typeof data["session"] === "object" && data["session"] !== null && (data["session"] as Record<string, unknown>)["sessionId"] === sessionId) ||
        (typeof data["handle"] === "object" && data["handle"] !== null && (data["handle"] as Record<string, unknown>)["sessionId"] === sessionId) ||
        data["agentSessionId"] === sessionId;
      const matchesTask = agentTaskId && data["taskId"] === agentTaskId;

      if (!matchesSession && !matchesTask) return;

      const entry = eventToLogEntry(event);
      if (entry) {
        setEventLog((prev) => [...prev.slice(-99), entry]);
      }
    },
    [sessionId, agentTaskId],
  );

  useDaemonEvents(handleEvent);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [eventLog.length]);

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500/50">
          Live Activity
        </span>
        {eventLog.length > 0 && (
          <button
            onClick={() => setEventLog([])}
            className="text-[10px] text-cream-500/40 hover:text-cream-500/60 transition-colors"
          >
            Clear
          </button>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto rounded-lg border border-charcoal-50/20 bg-charcoal-400/50 p-2">
        {eventLog.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-[11px] text-cream-500/30">Waiting for events...</span>
          </div>
        ) : (
          <div className="space-y-1">
            {eventLog.map((entry) => (
              <div key={entry.id} className="flex items-start gap-2 py-0.5">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${LOG_VARIANT_DOT[entry.variant]}`} />
                <div className="min-w-0 flex-1">
                  <span className={`text-[11px] font-mono ${LOG_VARIANT_STYLES[entry.variant]}`}>
                    {entry.message}
                  </span>
                </div>
                <span className="shrink-0 text-[9px] font-mono text-cream-500/30 tabular-nums">
                  {new Date(entry.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Main Panel ──────────────────────────────────────────── */

export function AgentTheaterPanel(props: Record<string, unknown>) {
  const sessionId = props.sessionId as string | undefined;
  const taskId = props.taskId as string | undefined;
  const queryClient = useQueryClient();
  const { closePanel } = usePanelState();
  const { data: agents } = useAgents();

  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [killing, setKilling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState("");

  // Use SSE stream when taskId is provided
  const { messages: streamMessages, stage, isDone, error: streamError, isConnected } =
    useExecutionStream(taskId ?? null);

  const useStreamMode = Boolean(taskId);

  const agent = useMemo(
    () => agents?.find((a) => a.sessionId === sessionId),
    [agents, sessionId],
  );

  // Update elapsed time every second
  useEffect(() => {
    if (!agent?.startedAt) return;
    setElapsed(formatElapsed(agent.startedAt));
    const interval = setInterval(() => {
      setElapsed(formatElapsed(agent.startedAt));
    }, 1000);
    return () => clearInterval(interval);
  }, [agent?.startedAt]);

  const handleSend = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!message.trim()) return;
      setSending(true);
      setError(null);
      try {
        if (taskId) {
          await api.tasks.sendToAgent(taskId, message.trim());
        } else if (sessionId) {
          await api.agents.send(sessionId, message.trim());
        }
        setMessage("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to send message");
      } finally {
        setSending(false);
      }
    },
    [sessionId, taskId, message],
  );

  const handleKill = useCallback(async () => {
    setKilling(true);
    setError(null);
    try {
      if (taskId) {
        await api.tasks.cancelExecution(taskId);
      } else if (sessionId) {
        await api.agents.kill(sessionId);
      }
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
      closePanel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to kill agent");
    } finally {
      setKilling(false);
    }
  }, [sessionId, taskId, queryClient, closePanel]);

  if (!sessionId && !taskId) {
    return (
      <div className="flex items-center justify-center p-8 text-sm text-cream-500">
        No agent selected
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 p-5">
      {/* Header */}
      <div>
        <h3 className="text-sm font-semibold text-cream-100">Agent Theater</h3>
        <span className="text-[10px] text-cream-500 font-mono">
          {sessionId ? `Session: ${truncateId(sessionId)}` : `Task: ${truncateId(taskId!)}`}
        </span>
      </div>

      {/* Agent Metadata */}
      <div className="rounded-lg border border-charcoal-50/30 bg-charcoal-300 p-3">
        <div className="flex items-center gap-2 mb-3">
          <StatusDot
            status={isDone ? "default" : agentStatusToDot(agent?.status)}
            pulse={!isDone && agent?.status === "running"}
          />
          <span className="text-xs font-medium text-cream-200">
            {isDone ? "done" : (agent?.status ?? "unknown")}
          </span>
          {agent?.pid && (
            <Badge variant="muted" size="sm">PID {agent.pid}</Badge>
          )}
          {isConnected && (
            <Badge variant="default" size="sm">SSE</Badge>
          )}
        </div>

        <div className="space-y-1.5 text-[11px]">
          {(taskId ?? agent?.taskId) && (
            <div className="flex items-center justify-between">
              <span className="text-cream-500">Task</span>
              <span className="font-mono text-cream-300">{truncateId(taskId ?? agent?.taskId ?? "")}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-cream-500">Elapsed</span>
            <span className="font-mono text-cream-300">{elapsed || "--"}</span>
          </div>
          {sessionId && (
            <div className="flex items-center justify-between">
              <span className="text-cream-500">Session</span>
              <span className="font-mono text-cream-300">{truncateId(sessionId, 12)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button
          variant="danger"
          size="sm"
          onClick={() => void handleKill()}
          disabled={killing || isDone}
        >
          {killing ? "Killing..." : isDone ? "Done" : "Kill Agent"}
        </Button>
      </div>

      {/* Error */}
      {error && (
        <p className="text-xs text-fennec-red-400">{error}</p>
      )}

      {/* Main Content: Stream or EventLog */}
      {useStreamMode ? (
        <StreamingView
          messages={streamMessages}
          stage={stage}
          isDone={isDone}
          streamError={streamError}
          isConnected={isConnected}
        />
      ) : (
        <EventLogView
          sessionId={sessionId!}
          agentTaskId={agent?.taskId}
        />
      )}

      {/* Message Input */}
      <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Send message to agent..."
          disabled={isDone}
          className="flex-1 rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-2 text-sm text-cream-200 placeholder-cream-500/30 outline-none focus:border-teal-500/50 transition-colors disabled:opacity-40"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={sending || !message.trim() || isDone}>
          {sending ? "..." : "Send"}
        </Button>
      </form>
    </div>
  );
}
