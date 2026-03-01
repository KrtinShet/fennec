"use client";

import { useEffect, useRef, useState } from "react";
import type { DecompositionStage, ParsedMessage } from "@/lib/types";
import { Card, StatusDot } from "@/components/ui";
import { MessageRenderer } from "@/components/views/agent-output/message-renderer";

interface ExplorationViewProps {
  messages: ParsedMessage[];
  stage: DecompositionStage | null;
  elapsed: number;
  isConnected: boolean;
  error: string | null;
}

function formatElapsed(s: number): string {
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

const STAGES: { id: DecompositionStage; label: string; icon: string }[] = [
  { id: "running", label: "Starting", icon: "rocket" },
  { id: "exploring", label: "Exploring", icon: "search" },
  { id: "parsing", label: "Parsing Plan", icon: "code" },
  { id: "completed", label: "Complete", icon: "check" },
  { id: "failed", label: "Failed", icon: "x" },
];

function StageIcon({ icon, active }: { icon: string; active?: boolean }) {
  const cls = `w-3.5 h-3.5 ${active ? "text-teal-400" : "text-text-muted/40"}`;
  switch (icon) {
    case "rocket":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
          <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
          <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
          <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
        </svg>
      );
    case "search":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      );
    case "code":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case "check":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      );
    case "x":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </svg>
      );
    default:
      return null;
  }
}

function StagePipeline({ currentStage }: { currentStage: DecompositionStage | null }) {
  const currentIdx = STAGES.findIndex((s) => s.id === currentStage);
  const isFailed = currentStage === "failed";

  return (
    <div className="flex items-center gap-0.5">
      {STAGES.filter((s) => s.id !== "failed").map((stage, i) => {
        const isPast = i < currentIdx && !isFailed;
        const isCurrent = stage.id === currentStage;
        const isActive = isPast || isCurrent;

        return (
          <div key={stage.id} className="flex items-center gap-0.5">
            {i > 0 && (
              <div className={`h-px w-6 ${isPast ? "bg-teal-500/60" : "bg-bg-sunken"}`} />
            )}
            <div
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all duration-300 ${
                isCurrent
                  ? "bg-teal-500/15 text-teal-400 ring-1 ring-teal-500/30"
                  : isPast
                    ? "text-teal-400/60"
                    : "text-text-muted/30"
              }`}
            >
              <StageIcon icon={stage.icon} active={isActive} />
              <span className="hidden sm:inline">{stage.label}</span>
            </div>
          </div>
        );
      })}
      {isFailed && (
        <>
          <div className="h-px w-6 bg-fennec-red-500/40" />
          <div className="flex items-center gap-1.5 rounded-full bg-fennec-red-500/15 px-2.5 py-1 text-[11px] font-medium text-fennec-red-400 ring-1 ring-fennec-red-500/30">
            <StageIcon icon="x" active />
            <span>Failed</span>
          </div>
        </>
      )}
    </div>
  );
}

export function ExplorationView({ messages, stage, elapsed, isConnected, error }: ExplorationViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const toolCallCount = messages.filter((m) => m.type === "tool_use").length;
  const filesRead = messages.filter(
    (m) => m.type === "tool_use" && (m.toolName === "Read" || m.toolName === "Glob" || m.toolName === "Grep"),
  ).length;
  const edits = messages.filter(
    (m) => m.type === "tool_use" && (m.toolName === "Edit" || m.toolName === "Write"),
  ).length;

  // Auto-scroll unless user has scrolled up
  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, autoScroll]);

  function handleScroll() {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    const atBottom = scrollHeight - scrollTop - clientHeight < 60;
    setAutoScroll(atBottom);
  }

  const isActive = stage !== "completed" && stage !== "failed";

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <StatusDot status={isActive ? "active" : stage === "failed" ? "default" : "completed"} pulse={isActive} />
            <h2 className="text-base font-semibold text-text-primary">
              {isActive ? "Agent is exploring your codebase..." : stage === "failed" ? "Decomposition failed" : "Exploration complete"}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {isConnected && (
              <span className="flex items-center gap-1.5 rounded-full bg-teal-500/10 px-2.5 py-1 text-[10px] font-medium text-teal-400">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse" />
                Live
              </span>
            )}
            <span className="font-mono text-xs text-text-muted tabular-nums">{formatElapsed(elapsed)}</span>
          </div>
        </div>

        {/* Stage pipeline */}
        <StagePipeline currentStage={stage} />
      </div>

      {/* Stats strip */}
      <div className="flex items-center gap-4 rounded-lg border border-border-subtle bg-bg-surface/30 px-4 py-2.5">
        <Stat label="Tools Called" value={toolCallCount} />
        <div className="h-4 w-px bg-border-subtle" />
        <Stat label="Files Read" value={filesRead} />
        <div className="h-4 w-px bg-border-subtle" />
        <Stat label="Edits" value={edits} />
        {isActive && (
          <>
            <div className="h-4 w-px bg-border-subtle" />
            <div className="flex items-center gap-2 ml-auto">
              <div className="flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1 w-1 rounded-full bg-teal-400 animate-bounce"
                    style={{ animationDelay: `${i * 150}ms` }}
                  />
                ))}
              </div>
              <span className="text-[10px] text-text-muted/50">Processing</span>
            </div>
          </>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-fennec-red-700/30 bg-fennec-red-900/10 px-4 py-3 space-y-1">
          <div className="flex items-center gap-2">
            <svg className="h-4 w-4 text-fennec-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <p className="text-sm font-medium text-fennec-red-300">Decomposition Error</p>
          </div>
          <p className="text-sm text-fennec-red-400/80 pl-6">{error}</p>
        </div>
      )}

      {/* Agent activity stream */}
      <Card className="overflow-hidden px-0 py-0">
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2.5">
          <div className="flex items-center gap-2">
            <svg className="h-3.5 w-3.5 text-text-muted/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <span className="text-xs font-medium text-text-secondary">Agent Activity</span>
          </div>
          <div className="flex items-center gap-3">
            {!autoScroll && (
              <button
                onClick={() => {
                  setAutoScroll(true);
                  if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                }}
                className="rounded-md bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-teal-400 hover:bg-teal-500/20 transition-colors"
              >
                Scroll to bottom
              </button>
            )}
            <span className="text-[10px] text-text-muted/40 font-mono tabular-nums">{messages.length} events</span>
          </div>
        </div>
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="max-h-[600px] overflow-y-auto p-4"
        >
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-3">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-2 w-2 rounded-full bg-teal-500/40 animate-bounce"
                    style={{ animationDelay: `${i * 200}ms` }}
                  />
                ))}
              </div>
              <p className="text-sm text-text-muted/50">Waiting for agent to start...</p>
            </div>
          ) : (
            <MessageRenderer messages={messages} />
          )}
        </div>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-sm font-semibold text-text-primary tabular-nums">{value}</span>
      <span className="text-[10px] text-text-muted/50">{label}</span>
    </div>
  );
}
