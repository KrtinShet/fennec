"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { DiffView, type DiffLine } from "./diff-view";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pause, Play, X, SendHorizonal } from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export type LineColor =
  | "command"
  | "output"
  | "error"
  | "success"
  | "thinking"
  | "info";

export interface TerminalLine {
  id: string;
  timestamp: Date;
  text: string;
  color: LineColor;
  diff?: { filePath: string; lines: DiffLine[] };
}

export interface AgentOption {
  id: string;
  name: string;
}

type AgentStatus = "running" | "idle";

// ─── Color map ───────────────────────────────────────────────────────────────

const LINE_COLORS: Record<LineColor, string> = {
  command: "text-cyan-400",
  output: "text-foreground/90",
  error: "text-red-400",
  success: "text-emerald-400",
  thinking: "text-muted-foreground/50",
  info: "text-blue-400",
};

// ─── Mock data ───────────────────────────────────────────────────────────────

const MOCK_AGENTS: AgentOption[] = [
  { id: "agent-1", name: "fennec-coder" },
  { id: "agent-2", name: "fennec-reviewer" },
  { id: "agent-3", name: "fennec-planner" },
];

const MOCK_DIFF: { filePath: string; lines: DiffLine[] } = {
  filePath: "src/auth/oauth.ts",
  lines: [
    {
      type: "context",
      content: "import { AuthConfig } from './config';",
      lineNumber: 1,
    },
    { type: "context", content: "", lineNumber: 2 },
    {
      type: "remove",
      content: "export function authenticate(token: string) {",
      lineNumber: 3,
    },
    {
      type: "add",
      content:
        "export async function authenticate(token: string): Promise<AuthResult> {",
      lineNumber: 3,
    },
    {
      type: "context",
      content: "  const config = getConfig();",
      lineNumber: 4,
    },
    {
      type: "remove",
      content: "  return validateToken(token);",
      lineNumber: 5,
    },
    {
      type: "add",
      content: "  const result = await validateToken(token);",
      lineNumber: 5,
    },
    { type: "add", content: "  if (!result.valid) {", lineNumber: 6 },
    {
      type: "add",
      content: "    throw new AuthError('Invalid token', result.reason);",
      lineNumber: 7,
    },
    { type: "add", content: "  }", lineNumber: 8 },
    { type: "add", content: "  return result;", lineNumber: 9 },
    { type: "context", content: "}", lineNumber: 10 },
  ],
};

function createMockSequence(): Omit<TerminalLine, "id" | "timestamp">[] {
  return [
    { text: "$ fennec run task-1842 --agent fennec-coder", color: "command" },
    {
      text: "Initializing agent fennec-coder (claude-sonnet-4-5-20250514)...",
      color: "thinking",
    },
    { text: "Connected to workspace ws_fennec-v2", color: "info" },
    { text: "Analyzing codebase...", color: "thinking" },
    { text: "Scanned 247 files in 1.2s", color: "output" },
    { text: "Found 3 files to modify:", color: "output" },
    { text: "  src/auth/oauth.ts", color: "output" },
    { text: "  src/auth/middleware.ts", color: "output" },
    { text: "  src/auth/__tests__/oauth.test.ts", color: "output" },
    { text: "Writing src/auth/oauth.ts...", color: "info" },
    { text: "", color: "output", diff: MOCK_DIFF },
    { text: "Writing src/auth/middleware.ts...", color: "info" },
    { text: "Writing src/auth/__tests__/oauth.test.ts...", color: "info" },
    { text: "$ pnpm test -- --filter auth", color: "command" },
    { text: "Running test suite...", color: "thinking" },
    { text: "  PASS  src/auth/__tests__/oauth.test.ts", color: "success" },
    { text: "  PASS  src/auth/__tests__/middleware.test.ts", color: "success" },
    { text: "  FAIL  src/auth/__tests__/session.test.ts", color: "error" },
    { text: "    Expected: valid session token", color: "error" },
    { text: "    Received: undefined", color: "error" },
    { text: "Fixing failing test...", color: "thinking" },
    { text: "Retrying tests...", color: "thinking" },
    { text: "  PASS  src/auth/__tests__/session.test.ts", color: "success" },
    { text: "Tests: 15/15 passed", color: "success" },
    {
      text: "Task complete. 3 files changed, 127 lines added, 12 lines removed.",
      color: "success",
    },
  ];
}

// ─── Component ───────────────────────────────────────────────────────────────

interface LiveTerminalProps {
  className?: string;
}

export function LiveTerminal({ className }: LiveTerminalProps) {
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [status, setStatus] = useState<AgentStatus>("idle");
  const [isPaused, setIsPaused] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState(MOCK_AGENTS[0].id);
  const [messageInput, setMessageInput] = useState("");
  const [userScrolled, setUserScrolled] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const sequenceIndex = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const _agentName =
    MOCK_AGENTS.find((a) => a.id === selectedAgent)?.name ?? "unknown";

  // Auto-scroll logic
  const scrollToBottom = useCallback(() => {
    if (!userScrolled && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [userScrolled]);

  // Detect manual scroll
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setUserScrolled(!isAtBottom);
  }, []);

  // Stream mock lines
  useEffect(() => {
    if (status !== "running" || isPaused) return;

    const sequence = createMockSequence();

    function pushNext() {
      if (sequenceIndex.current >= sequence.length) {
        setStatus("idle");
        return;
      }

      const entry = sequence[sequenceIndex.current];
      sequenceIndex.current += 1;

      const newLine: TerminalLine = {
        id: `line-${Date.now()}-${sequenceIndex.current}`,
        timestamp: new Date(),
        ...entry,
      };

      setLines((prev) => [...prev, newLine]);

      // Variable delay to simulate realistic timing
      const delay =
        entry.color === "thinking"
          ? 800
          : entry.diff
            ? 400
            : 150 + Math.random() * 200;
      timerRef.current = setTimeout(pushNext, delay);
    }

    timerRef.current = setTimeout(pushNext, 300);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [status, isPaused]);

  // Scroll to bottom when new lines arrive
  useEffect(() => {
    scrollToBottom();
  }, [lines, scrollToBottom]);

  const handleStart = () => {
    setLines([]);
    sequenceIndex.current = 0;
    setStatus("running");
    setIsPaused(false);
    setUserScrolled(false);
  };

  const handlePauseResume = () => {
    setIsPaused((prev) => !prev);
  };

  const handleCancel = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setStatus("idle");
    setIsPaused(false);
    setLines((prev) => [
      ...prev,
      {
        id: `line-cancel-${Date.now()}`,
        timestamp: new Date(),
        text: "Agent run cancelled by user.",
        color: "error",
      },
    ]);
  };

  const handleSendMessage = () => {
    if (!messageInput.trim()) return;
    setLines((prev) => [
      ...prev,
      {
        id: `line-msg-${Date.now()}`,
        timestamp: new Date(),
        text: `[user] ${messageInput}`,
        color: "info",
      },
    ]);
    setMessageInput("");
  };

  const formatTime = (d: Date) =>
    d.toLocaleTimeString("en-US", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

  return (
    <div
      className={cn(
        "flex flex-col h-full bg-background rounded-t-lg overflow-hidden",
        className,
      )}
    >
      {/* ── Header bar ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 px-3 py-2 border-b border-border/20 bg-muted/50 shrink-0">
        {/* Agent selector */}
        <Select value={selectedAgent} onValueChange={setSelectedAgent}>
          <SelectTrigger className="h-7 w-[160px] bg-transparent border-border/30 text-xs font-mono">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MOCK_AGENTS.map((agent) => (
              <SelectItem
                key={agent.id}
                value={agent.id}
                className="text-xs font-mono"
              >
                {agent.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Status indicator */}
        <div className="flex items-center gap-1.5">
          <div
            className={cn(
              "h-2 w-2 rounded-full",
              status === "running"
                ? "bg-emerald-400 animate-pulse"
                : "bg-zinc-600",
            )}
          />
          <span className="text-[11px] font-mono text-muted-foreground">
            {status === "running" ? (isPaused ? "paused" : "running") : "idle"}
          </span>
        </div>

        {/* Task name */}
        <span className="text-[11px] text-muted-foreground/60 font-mono truncate flex-1">
          task-1842: Add OAuth token validation
        </span>

        {/* Start button (when idle) */}
        {status === "idle" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleStart}
            className="h-6 px-2 text-[10px] text-emerald-400 hover:text-emerald-300"
          >
            <Play className="h-3 w-3 mr-1" />
            Run
          </Button>
        )}
      </div>

      {/* ── Terminal body ───────────────────────────────────────────── */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-3 font-mono text-xs leading-[1.4] scrollbar-thin scrollbar-track-transparent scrollbar-thumb-border/30"
      >
        {lines.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-muted-foreground/30 text-xs">
              No output yet. Click Run to start the agent.
            </span>
          </div>
        ) : (
          <div className="space-y-0.5">
            {lines.map((line) => (
              <div key={line.id}>
                {/* Text line */}
                {line.text && (
                  <div className="flex gap-2">
                    <span className="text-muted-foreground/40 text-[10px] shrink-0 select-none w-[60px] text-right">
                      {formatTime(line.timestamp)}
                    </span>
                    <span className={cn(LINE_COLORS[line.color])}>
                      {line.text}
                    </span>
                  </div>
                )}
                {/* Inline diff */}
                {line.diff && (
                  <div className="ml-[68px] my-1.5">
                    <DiffView
                      filePath={line.diff.filePath}
                      lines={line.diff.lines}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Intervention controls bar ──────────────────────────────── */}
      <div className="flex items-center gap-2 px-3 py-2 border-t border-border/20 bg-muted/50 shrink-0">
        {/* Pause/Resume */}
        <Button
          variant="ghost"
          size="sm"
          onClick={handlePauseResume}
          disabled={status !== "running"}
          className="h-7 px-2 text-[11px]"
        >
          {isPaused ? (
            <>
              <Play className="h-3 w-3 mr-1" />
              Resume
            </>
          ) : (
            <>
              <Pause className="h-3 w-3 mr-1" />
              Pause
            </>
          )}
        </Button>

        {/* Cancel */}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleCancel}
          disabled={status !== "running"}
          className="h-7 px-2 text-[11px] text-red-400 hover:text-red-300 hover:bg-red-500/10"
        >
          <X className="h-3 w-3 mr-1" />
          Cancel
        </Button>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Send message input */}
        <div className="flex items-center gap-1.5 max-w-[320px] w-full">
          <Input
            value={messageInput}
            onChange={(e) => setMessageInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
            placeholder="Send message to agent..."
            className="h-7 bg-transparent border-border/30 text-xs font-mono placeholder:text-muted-foreground/30"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSendMessage}
            disabled={!messageInput.trim()}
            className="h-7 w-7 p-0 shrink-0"
          >
            <SendHorizonal className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
