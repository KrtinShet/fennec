import type { ParsedAgentMessage, AgentMessageType } from "../../lib/types.js";

/* ─── Dot colors by message type ─────────────────────────── */

const DOT_COLORS: Record<AgentMessageType, string> = {
  text: "bg-cream-500/40",
  "tool-call": "bg-teal-400",
  "tool-result": "bg-teal-300",
  error: "bg-fennec-red-400",
  status: "bg-cream-300",
};

/* ─── Props ──────────────────────────────────────────────── */

interface AgentTimelineProps {
  messages: ParsedAgentMessage[];
  active?: boolean;
}

/* ─── AgentTimeline ──────────────────────────────────────── */

export function AgentTimeline({ messages, active = false }: AgentTimelineProps) {
  return (
    <div className="relative flex flex-col items-center py-3">
      {/* Vertical line */}
      <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-charcoal-50/20" />

      {/* Dots */}
      {messages.map((msg, i) => {
        const isLast = i === messages.length - 1;
        const dotSize = isLast ? "h-2 w-2" : "h-1.5 w-1.5";
        const pulse = isLast && active ? "animate-pulse-dot" : "";

        return (
          <div
            key={i}
            className="relative flex items-center justify-center"
            style={{ height: 40 }}
          >
            <span
              className={`relative z-10 rounded-full ${dotSize} ${DOT_COLORS[msg.type]} ${pulse}`}
            />
          </div>
        );
      })}
    </div>
  );
}
