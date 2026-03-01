"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/api";
import { useAgents } from "@/hooks/use-queries";
import { useExecutionStream } from "@/hooks/use-execution-stream";
import { useDaemonEvents } from "@/hooks/use-daemon-events";
import { usePanelState } from "@/hooks/use-panel";
import { Button, Badge, StatusDot } from "@/components/ui";
import { ToolCallCard } from "@/components/chat/tools/tool-call-card";
import { CodeBlock } from "@/components/chat/code-block";
import type { AgentMessage, DaemonEvent, ExecutionStage, ParsedMessage } from "@/lib/types";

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
  queued: "bg-text-muted/20 text-text-secondary",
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

/* ─── Markdown for assistant messages ─────────────────────── */

function AssistantMarkdown({ content }: { content: string }) {
  return (
    <div className="chat-markdown text-[13px] leading-relaxed text-text-primary">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          code({ className, children, ref: _ref, ...props }: ComponentPropsWithoutRef<"code"> & { ref?: unknown }) {
            const match = /language-(\w+)/.exec(className ?? "");
            const lang = match?.[1] ?? "";
            const codeStr = String(children).replace(/\n$/, "");
            if (!match) {
              return (
                <code className="rounded bg-bg-sunken px-1.5 py-0.5 text-xs font-mono text-teal-300" {...props}>
                  {children}
                </code>
              );
            }
            return <CodeBlock code={codeStr} language={lang} />;
          },
          pre({ children }) {
            return <>{children}</>;
          },
          a({ href, children }) {
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" className="text-teal-400 underline decoration-teal-400/30 hover:decoration-teal-400/60 transition-colors">
                {children}
              </a>
            );
          },
          ul({ children }) {
            return <ul className="my-1 list-disc pl-4 space-y-0.5">{children}</ul>;
          },
          ol({ children }) {
            return <ol className="my-1 list-decimal pl-4 space-y-0.5">{children}</ol>;
          },
          h1({ children }) {
            return <h1 className="mt-3 mb-1 text-base font-bold text-text-primary">{children}</h1>;
          },
          h2({ children }) {
            return <h2 className="mt-2 mb-1 text-sm font-semibold text-text-primary">{children}</h2>;
          },
          h3({ children }) {
            return <h3 className="mt-2 mb-0.5 text-sm font-semibold text-text-primary">{children}</h3>;
          },
          blockquote({ children }) {
            return <blockquote className="my-1 border-l-2 border-teal-500/40 pl-3 text-text-secondary italic">{children}</blockquote>;
          },
          p({ children }) {
            return <p className="my-1">{children}</p>;
          },
          hr() {
            return <hr className="my-2 border-border-default" />;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

/* ─── Tool call rendering ─────────────────────────────────── */

function ToolUseCard({ msg }: { msg: ParsedMessage }) {
  const toolName = msg.toolName ?? "Tool";
  const input = msg.toolInput ?? {};
  const lowerName = toolName.toLowerCase();

  // Build summary line like Claude Code does
  let summary: React.ReactNode;
  if (lowerName === "bash" || lowerName === "execute_command") {
    const cmd = (input["command"] ?? msg.command ?? "") as string;
    summary = <span className="font-mono truncate">$ {cmd}</span>;
  } else if (lowerName === "read" || lowerName === "read_file") {
    const path = (input["file_path"] ?? msg.filePath ?? "") as string;
    summary = <span className="font-mono truncate">{path}</span>;
  } else if (lowerName === "edit" || lowerName === "edit_file") {
    const path = (input["file_path"] ?? msg.filePath ?? "") as string;
    summary = <span className="font-mono truncate">{path}</span>;
  } else if (lowerName === "write" || lowerName === "write_file" || lowerName === "create_file") {
    const path = (input["file_path"] ?? msg.filePath ?? "") as string;
    summary = <span className="font-mono truncate">{path}</span>;
  } else if (lowerName === "glob" || lowerName === "grep" || lowerName === "search") {
    const pattern = (input["pattern"] ?? input["query"] ?? "") as string;
    summary = <span className="font-mono truncate">{pattern}</span>;
  } else {
    const keys = Object.keys(input);
    const first = keys[0];
    summary = first
      ? <span className="font-mono truncate">{first}: {String(input[first]).slice(0, 60)}</span>
      : <span className="text-text-muted/40">no input</span>;
  }

  // Icon based on tool type
  let icon: React.ReactNode = null;
  if (lowerName === "bash" || lowerName === "execute_command") {
    icon = (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" />
      </svg>
    );
  } else if (lowerName === "read" || lowerName === "read_file" || lowerName === "glob" || lowerName === "grep") {
    icon = (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    );
  } else if (lowerName === "edit" || lowerName === "edit_file" || lowerName === "write" || lowerName === "write_file" || lowerName === "create_file") {
    icon = (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
      </svg>
    );
  }

  return (
    <ToolCallCard
      toolName={toolName}
      summary={summary}
      icon={icon}
      defaultOpen={false}
    >
      {Object.keys(input).length > 0 && (
        <pre className="max-h-60 overflow-auto bg-bg-sunken p-3 text-xs font-mono text-text-secondary whitespace-pre-wrap">
          {JSON.stringify(input, null, 2)}
        </pre>
      )}
    </ToolCallCard>
  );
}

function ToolResultCard({ msg }: { msg: ParsedMessage }) {
  const content = msg.content;
  if (!content || content.length < 3) return null;

  const lines = content.split("\n");
  const preview = lines.length > 3
    ? `${lines.length} lines of output`
    : content.slice(0, 80);

  return (
    <ToolCallCard
      toolName="Result"
      summary={<span className="text-text-muted/50 truncate">{preview}</span>}
      defaultOpen={false}
    >
      <pre className="max-h-60 overflow-auto bg-bg-sunken p-3 text-xs font-mono text-text-secondary/70 whitespace-pre-wrap break-all">
        {content}
      </pre>
    </ToolCallCard>
  );
}

/* ─── EventBus fallback types (for sessionId-only mode) ───── */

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
      return { id: ++entryIdCounter, type, message: typeof data["stage"] === "string" ? data["stage"] : "Executing...", ts: event.ts, variant: "info" };
    case "agent.spawned":
      return { id: ++entryIdCounter, type, message: "Agent spawned", ts: event.ts, variant: "info" };
    case "agent.stuck":
      return { id: ++entryIdCounter, type, message: typeof data["reason"] === "string" ? data["reason"] : "Agent appears stuck", ts: event.ts, variant: "warning" };
    case "task.retrying":
      return { id: ++entryIdCounter, type, message: `Retrying (attempt ${String(data["attempt"] ?? "?")})`, ts: event.ts, variant: "warning" };
    case "agent.completed":
      return { id: ++entryIdCounter, type, message: "Agent completed", ts: event.ts, variant: "success" };
    case "task.completed":
      return { id: ++entryIdCounter, type, message: `Task completed${data["prUrl"] ? ` — PR: ${String(data["prUrl"])}` : ""}`, ts: event.ts, variant: "success" };
    case "task.failed":
      return { id: ++entryIdCounter, type, message: typeof data["error"] === "string" ? data["error"] : "Task failed", ts: event.ts, variant: "error" };
    default:
      return null;
  }
}

const LOG_VARIANT_STYLES: Record<EventLogEntry["variant"], string> = {
  info: "text-text-secondary", warning: "text-yellow-400", success: "text-teal-400", error: "text-fennec-red-400",
};
const LOG_VARIANT_DOT: Record<EventLogEntry["variant"], string> = {
  info: "bg-text-muted/40", warning: "bg-yellow-400", success: "bg-teal-400", error: "bg-fennec-red-400",
};

/* ─── Historical message conversion ──────────────────────── */

function agentMessageToParsed(msg: AgentMessage): ParsedMessage | null {
  if (msg.role === "system") {
    if (msg.content.startsWith("init:") || msg.content.startsWith("{")) return null;
    return { type: "system", content: msg.content };
  }

  // Agent messages: if content is valid JSON with a "type" field, it's a tool_use or tool_result
  if (msg.role === "agent" && msg.content.startsWith("{")) {
    try {
      const parsed = JSON.parse(msg.content) as Record<string, unknown>;
      const msgType = parsed["type"] as string | undefined;
      if (msgType === "tool_use") {
        return {
          type: "tool_use",
          content: (parsed["content"] as string) ?? "",
          toolName: parsed["toolName"] as string | undefined,
          toolInput: parsed["toolInput"] as Record<string, unknown> | undefined,
          filePath: parsed["filePath"] as string | undefined,
          command: parsed["command"] as string | undefined,
        };
      }
      if (msgType === "tool_result") {
        return {
          type: "tool_result",
          content: (parsed["content"] as string) ?? "",
        };
      }
    } catch {
      // Not JSON — treat as assistant text
    }
  }

  // Plain text agent message = assistant
  if (msg.role === "agent") {
    return { type: "assistant", content: msg.content };
  }

  // User messages
  if (msg.role === "user") {
    return { type: "system", content: `User: ${msg.content}` };
  }

  return null;
}

function useHistoricalMessages(taskId: string | null, skipIfStreaming: boolean) {
  const [messages, setMessages] = useState<ParsedMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const fetchedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!taskId || skipIfStreaming) {
      setMessages([]);
      setLoaded(false);
      fetchedRef.current = null;
      return;
    }

    // Don't re-fetch for the same task
    if (fetchedRef.current === taskId) return;
    fetchedRef.current = taskId;

    setLoading(true);
    void (async () => {
      try {
        const sessions = await api.tasks.listSessions(taskId);
        if (sessions.length === 0) {
          setMessages([]);
          setLoaded(true);
          setLoading(false);
          return;
        }
        // Use the most recent session
        const session = sessions[0]!;
        const dbMessages = await api.tasks.listSessionMessages(taskId, session.id);
        const parsed = dbMessages
          .map(agentMessageToParsed)
          .filter((m): m is ParsedMessage => m !== null);
        setMessages(parsed);
        setLoaded(true);
      } catch {
        // Silently fail — historical data is optional
        setLoaded(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [taskId, skipIfStreaming]);

  return { messages, loading, loaded };
}

/* ─── Streaming View ──────────────────────────────────────── */

function StreamingView({
  messages,
  stage,
  isDone,
  streamError,
  isConnected,
  isHistorical,
  historyLoading,
}: {
  messages: ParsedMessage[];
  stage: ExecutionStage | null;
  isDone: boolean;
  streamError: string | null;
  isConnected: boolean;
  isHistorical?: boolean;
  historyLoading?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Group consecutive tool_use + tool_result into a tool group
  const toolGroupCount = messages.filter((m) => m.type === "tool_use").length;

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Stage Badge */}
      {stage && (
        <div className="mb-2 flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${STAGE_COLORS[stage] ?? "bg-text-muted/20 text-text-secondary"}`}>
            {!isDone && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
            {STAGE_LABELS[stage] ?? stage}
          </span>
          {isHistorical && (
            <span className="text-[9px] text-text-muted/30">historical</span>
          )}
          {isConnected && !isDone && !isHistorical && (
            <span className="text-[9px] text-text-muted/30">streaming</span>
          )}
          {toolGroupCount > 0 && (
            <span className="text-[9px] text-text-muted/30">{toolGroupCount} tool calls</span>
          )}
        </div>
      )}

      {streamError && (
        <div className="mb-2 rounded-lg border border-fennec-red-500/20 bg-fennec-red-500/5 px-3 py-2 text-xs text-fennec-red-400">
          {streamError}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-2 rounded-lg border border-border-default bg-bg-page/50 p-3">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-[11px] text-text-muted/30">
              {historyLoading ? "Loading history..." : isHistorical ? "No messages recorded" : isConnected ? "Waiting for agent output..." : "Connecting..."}
            </span>
          </div>
        ) : (
          <>
            {messages.map((msg, i) => {
              switch (msg.type) {
                case "assistant":
                  return (
                    <div key={i} className="rounded-lg bg-bg-surface/50 px-3.5 py-2.5">
                      <AssistantMarkdown content={msg.content} />
                    </div>
                  );
                case "tool_use":
                  return <ToolUseCard key={i} msg={msg} />;
                case "tool_result":
                  return <ToolResultCard key={i} msg={msg} />;
                case "system":
                  // Hide noisy init messages, show meaningful ones
                  if (msg.content.startsWith("init:") || msg.content.startsWith("{")) return null;
                  return (
                    <div key={i} className="flex justify-center py-1">
                      <span className="rounded-full bg-bg-surface px-3 py-0.5 text-[10px] text-text-muted/50">
                        {msg.content}
                      </span>
                    </div>
                  );
                default:
                  return null;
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
      if (entry) setEventLog((prev) => [...prev.slice(-99), entry]);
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
        <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/50">Live Activity</span>
        {eventLog.length > 0 && (
          <button onClick={() => setEventLog([])} className="text-[10px] text-text-muted/40 hover:text-text-muted/60 transition-colors">Clear</button>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto rounded-lg border border-border-default bg-bg-page/50 p-2">
        {eventLog.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-[11px] text-text-muted/30">Waiting for events...</span>
          </div>
        ) : (
          <div className="space-y-1">
            {eventLog.map((entry) => (
              <div key={entry.id} className="flex items-start gap-2 py-0.5">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${LOG_VARIANT_DOT[entry.variant]}`} />
                <span className={`flex-1 min-w-0 text-[11px] font-mono ${LOG_VARIANT_STYLES[entry.variant]}`}>{entry.message}</span>
                <span className="shrink-0 text-[9px] font-mono text-text-muted/30 tabular-nums">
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

  const { messages: streamMessages, stage, isDone, error: streamError, isConnected } =
    useExecutionStream(taskId ?? null);

  // Load historical messages when stream is not active (no live data)
  const streamHasMessages = streamMessages.length > 0;
  const skipHistorical = isConnected || streamHasMessages;
  const { messages: historicalMessages, loading: historyLoading, loaded: historyLoaded } =
    useHistoricalMessages(taskId ?? null, skipHistorical);

  // Use stream messages if we have them, otherwise fall back to historical
  const displayMessages = streamHasMessages ? streamMessages : historicalMessages;
  const isHistoricalView = !streamHasMessages && historyLoaded && historicalMessages.length > 0;

  const useStreamMode = Boolean(taskId);

  const agent = useMemo(
    () => agents?.find((a) => a.sessionId === sessionId),
    [agents, sessionId],
  );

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
      <div className="flex items-center justify-center p-8 text-sm text-text-muted">
        No agent selected
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3 p-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Agent Theater</h3>
          <span className="text-[10px] text-text-muted font-mono">
            {sessionId ? `Session: ${truncateId(sessionId)}` : `Task: ${truncateId(taskId!)}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isConnected && <Badge variant="default" size="sm">SSE</Badge>}
          <Button
            variant="danger"
            size="sm"
            onClick={() => void handleKill()}
            disabled={killing || isDone}
          >
            {killing ? "Killing..." : isDone ? "Done" : "Kill"}
          </Button>
        </div>
      </div>

      {/* Compact agent info */}
      <div className="flex items-center gap-3 rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-[11px]">
        <StatusDot
          status={isDone ? "default" : agentStatusToDot(agent?.status)}
          pulse={!isDone && agent?.status === "running"}
        />
        <span className="text-text-secondary">{isDone ? "done" : (agent?.status ?? "running")}</span>
        {agent?.pid && <span className="text-text-muted/40">PID {agent.pid}</span>}
        <span className="ml-auto font-mono text-text-muted/40 tabular-nums">{elapsed || "--"}</span>
      </div>

      {error && <p className="text-xs text-fennec-red-400">{error}</p>}

      {/* Main Content */}
      {useStreamMode ? (
        <StreamingView
          messages={displayMessages}
          stage={isHistoricalView ? "completed" : stage}
          isDone={isDone || isHistoricalView}
          streamError={streamError}
          isConnected={isConnected}
          isHistorical={isHistoricalView}
          historyLoading={historyLoading}
        />
      ) : (
        <EventLogView sessionId={sessionId!} agentTaskId={agent?.taskId} />
      )}

      {/* Message Input */}
      <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Send message to agent..."
          disabled={isDone}
          className="flex-1 rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder-text-muted/30 outline-none focus:border-teal-500/50 transition-colors disabled:opacity-40"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={sending || !message.trim() || isDone}>
          {sending ? "..." : "Send"}
        </Button>
      </form>
    </div>
  );
}
