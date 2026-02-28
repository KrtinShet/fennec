"use client";

import { useEffect, useRef } from "react";
import type { DecompositionStage, ParsedMessage } from "@/lib/types";
import { Card, Badge, StatusDot, ProgressBar, CollapsibleBlock } from "@/components/ui";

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

function stageProgress(stage: DecompositionStage | null): number {
  switch (stage) {
    case "running":
    case "exploring":
      return 30;
    case "parsing":
      return 80;
    case "completed":
      return 100;
    case "failed":
      return 100;
    default:
      return 10;
  }
}

function stageLabel(stage: DecompositionStage | null): string {
  switch (stage) {
    case "running":
      return "Starting agent";
    case "exploring":
      return "Exploring codebase";
    case "parsing":
      return "Parsing plan";
    case "completed":
      return "Complete";
    case "failed":
      return "Failed";
    default:
      return "Connecting";
  }
}

export function ExplorationView({ messages, stage, elapsed, isConnected, error }: ExplorationViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const toolCallCount = messages.filter((m) => m.type === "tool_use").length;
  const filesRead = messages.filter(
    (m) => m.type === "tool_use" && (m.toolName === "Read" || m.toolName === "Glob" || m.toolName === "Grep"),
  ).length;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const isActive = stage !== "completed" && stage !== "failed";

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Status bar */}
      <div className="flex items-center gap-3">
        <StatusDot status={isActive ? "active" : "completed"} pulse={isActive} />
        <span className="text-sm font-medium text-cream-200">{stageLabel(stage)}</span>
        <span className="font-mono text-xs text-cream-500 tabular-nums">{formatElapsed(elapsed)}</span>
        <div className="flex items-center gap-2 ml-auto">
          <Badge variant="muted">{toolCallCount} tools</Badge>
          <Badge variant="muted">{filesRead} reads</Badge>
          {isConnected && <Badge variant="teal" dot pulse>live</Badge>}
        </div>
      </div>

      {/* Progress */}
      <ProgressBar value={stageProgress(stage)} color={stage === "failed" ? "red" : "teal"} />

      {/* Error */}
      {error && (
        <Card className="border-fennec-red-700/30 bg-fennec-red-900/20 px-4 py-3">
          <p className="text-sm text-fennec-red-300">{error}</p>
        </Card>
      )}

      {/* Agent activity stream */}
      <Card className="px-0 py-0">
        <div className="flex items-center justify-between border-b border-charcoal-50/15 px-4 py-2">
          <span className="text-xs font-medium text-cream-400">Agent Activity</span>
          <span className="text-[10px] text-cream-500/40 font-mono">{messages.length} events</span>
        </div>
        <div ref={scrollRef} className="max-h-[500px] overflow-y-auto p-3 space-y-1.5">
          {messages.length === 0 && (
            <p className="py-6 text-center text-sm text-cream-500/40">Waiting for agent output...</p>
          )}
          {messages.map((msg, i) => (
            <MessageRow key={i} message={msg} />
          ))}
        </div>
      </Card>
    </div>
  );
}

function MessageRow({ message }: { message: ParsedMessage }) {
  switch (message.type) {
    case "tool_use":
      return (
        <div className="flex items-start gap-2 py-1">
          <Badge variant="teal" size="sm">{message.toolName ?? "tool"}</Badge>
          {message.filePath && (
            <span className="font-mono text-xs text-cream-400 truncate">{message.filePath}</span>
          )}
          {message.command && (
            <span className="font-mono text-xs text-cream-400 truncate">{message.command}</span>
          )}
          {!message.filePath && !message.command && message.content && (
            <span className="text-xs text-cream-500 truncate">{message.content.slice(0, 120)}</span>
          )}
        </div>
      );

    case "tool_result":
      return (
        <CollapsibleBlock
          title={`Result (${message.content.length} chars)`}
          className="ml-4"
        >
          <pre className="max-h-32 overflow-auto whitespace-pre-wrap text-[11px] text-cream-500 font-mono">
            {message.content.slice(0, 2000)}
          </pre>
        </CollapsibleBlock>
      );

    case "assistant":
      return (
        <p className="py-0.5 text-sm text-cream-300 whitespace-pre-wrap leading-relaxed">
          {message.content}
        </p>
      );

    case "system":
      return (
        <p className="py-0.5 text-xs text-cream-500/60 italic">{message.content}</p>
      );

    default:
      return null;
  }
}
