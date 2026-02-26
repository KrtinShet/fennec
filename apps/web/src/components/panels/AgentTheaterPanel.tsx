import { useState, useCallback, useRef, useEffect } from "react";
import { useAgents } from "../../hooks/useDaemon.js";
import { useDaemonEvents } from "../../hooks/use-daemon-events.js";
import { api } from "../../lib/api.js";
import { formatUptime } from "../../lib/format.js";
import { parseAgentMessage } from "../../lib/format.js";
import type { DaemonEvent, ParsedAgentMessage } from "../../lib/types.js";
import { SlidePanel, StatusDot, Button } from "../ui/index.js";
import { AgentMessageBlock } from "../agent/AgentMessageBlock.js";
import { AgentTimeline } from "../agent/AgentTimeline.js";

/* ─── Props ──────────────────────────────────────────────── */

interface AgentTheaterPanelProps {
  sessionId: string;
  onClose: () => void;
}

/* ─── AgentTheaterPanel ──────────────────────────────────── */

export function AgentTheaterPanel({ sessionId, onClose }: AgentTheaterPanelProps) {
  const { agents } = useAgents();
  const agent = agents?.find((a) => a.sessionId === sessionId) ?? null;

  const [messages, setMessages] = useState<ParsedAgentMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [sending, setSending] = useState(false);
  const [killing, setKilling] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Subscribe to agent events
  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      if (
        (event.event === "agent.message" || event.event === "agent:message") &&
        String(event.data["sessionId"]) === sessionId
      ) {
        const raw = String(event.data["message"] ?? "");
        if (raw) {
          setMessages((prev) => [...prev, parseAgentMessage(raw)]);
        }
      }
      // Handle completion / stuck events as status messages
      if (
        (event.event === "agent.completed" || event.event === "agent:completed") &&
        String(event.data["sessionId"]) === sessionId
      ) {
        setMessages((prev) => [
          ...prev,
          { type: "status", content: "Agent completed", timestamp: Date.now() },
        ]);
      }
      if (
        (event.event === "agent.stuck" || event.event === "agent:stuck") &&
        String(event.data["sessionId"]) === sessionId
      ) {
        const reason = String(event.data["reason"] ?? "unknown");
        setMessages((prev) => [
          ...prev,
          { type: "error", content: `Agent stuck: ${reason}`, timestamp: Date.now() },
        ]);
      }
    },
    [sessionId],
  );
  useDaemonEvents(handleEvent);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  async function handleSend() {
    if (!inputValue.trim() || sending) return;
    setSending(true);
    try {
      await api.agents.send(sessionId, inputValue.trim());
      setInputValue("");
    } catch {
      // ignore
    } finally {
      setSending(false);
    }
  }

  async function handleKill() {
    if (killing) return;
    setKilling(true);
    try {
      await api.agents.kill(sessionId);
      onClose();
    } catch {
      setKilling(false);
    }
  }

  const isActive = agent?.status === "active";
  const statusKey = isActive ? "active" : agent ? "idle" : "completed";
  const elapsed = agent?.startedAt ? formatUptime(agent.startedAt) : "--";

  return (
    <SlidePanel open={true} onClose={onClose} title="Agent Theater" width="w-[640px]">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-charcoal-50/20 px-5 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <StatusDot status={statusKey} pulse={isActive} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-cream-100 truncate">
                {sessionId.slice(0, 12)}
              </span>
              {agent?.taskId && (
                <span className="text-[11px] text-cream-500 truncate">
                  Task {agent.taskId.slice(0, 8)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono text-cream-500/50 tabular-nums">
              <span>uptime {elapsed}</span>
              {agent?.pid && <span>PID {agent.pid}</span>}
            </div>
          </div>
        </div>
        <Button variant="danger" size="sm" onClick={handleKill} disabled={killing}>
          {killing ? "..." : "Kill"}
        </Button>
      </div>

      {/* Messages area: timeline + stream */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Timeline gutter */}
        {messages.length > 0 && (
          <div className="w-8 shrink-0 border-r border-charcoal-50/15 overflow-y-hidden">
            <AgentTimeline messages={messages} active={isActive} />
          </div>
        )}

        {/* Message stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center py-20">
              <p className="text-xs text-cream-500/40">Waiting for agent output...</p>
            </div>
          ) : (
            <div className="divide-y divide-charcoal-50/10">
              {messages.map((msg, i) => (
                <AgentMessageBlock
                  key={`${i}-${msg.timestamp}`}
                  message={msg}
                  isLast={i === messages.length - 1}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Input bar */}
      <div className="border-t border-charcoal-50/20 px-4 py-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void handleSend(); }}
            placeholder="Send message to agent..."
            className="flex-1 rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-xs text-cream-200 placeholder-cream-500/40 outline-none focus:border-teal-500/40 transition-colors"
          />
          <Button variant="secondary" size="sm" onClick={() => void handleSend()} disabled={sending || !inputValue.trim()}>
            Send
          </Button>
        </div>
      </div>
    </SlidePanel>
  );
}
