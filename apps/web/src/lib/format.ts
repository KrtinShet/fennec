export function formatUsd(amount: number | string): string {
  const n = Number(amount) || 0;
  return `$${n.toFixed(2)}`;
}

export function formatTokens(count: number | string): string {
  const n = Number(count) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function relativeTime(ts: number | string): string {
  const millis = typeof ts === "string" ? new Date(ts).getTime() : ts;
  const diff = Math.floor((Date.now() - millis) / 1000);
  if (diff < 5) return "just now";
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function formatUptime(startedAt: number): string {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

export function formatTimestamp(ts: number): string {
  return new Date(ts).toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export type AgentMessageType = "text" | "tool-call" | "tool-result" | "error" | "status";

export interface ParsedAgentMessage {
  type: AgentMessageType;
  content: string;
  toolName?: string;
  timestamp: number;
}

export function parseAgentMessage(raw: string): ParsedAgentMessage {
  const now = Date.now();
  const trimmed = raw.trim();

  // Tool calls
  if (trimmed.startsWith("Tool:") || trimmed.includes("tool_use")) {
    const toolMatch = trimmed.match(/Tool:\s*(\S+)/);
    return {
      type: "tool-call",
      content: trimmed,
      toolName: toolMatch?.[1],
      timestamp: now,
    };
  }

  // Tool results
  if (trimmed.startsWith("Result:") || trimmed.startsWith("tool_result")) {
    return { type: "tool-result", content: trimmed, timestamp: now };
  }

  // Errors
  if (/^(?:Error|error):/.test(trimmed)) {
    return { type: "error", content: trimmed, timestamp: now };
  }

  // Status updates (e.g. "Step 2 of 5")
  if (/Step \d+ of \d+/i.test(trimmed)) {
    return { type: "status", content: trimmed, timestamp: now };
  }

  return { type: "text", content: trimmed, timestamp: now };
}

export function summarizeEvent(eventName: string, data: Record<string, unknown>): string {
  switch (eventName) {
    case "task.created":
      return `Task created: ${String(data["title"] ?? data["taskId"] ?? "unknown")}`;
    case "task.assigned":
      return `Task ${String(data["taskId"] ?? "").slice(0, 8)} assigned`;
    case "task.status_changed":
      return `Task ${String(data["taskId"] ?? "").slice(0, 8)}: ${String(data["from"] ?? "?")} → ${String(data["to"] ?? "?")}`;
    case "agent.spawned":
      return `Agent spawned: ${String((data["handle"] as Record<string, unknown>)?.["sessionId"] ?? "").slice(0, 8)}`;
    case "agent.completed":
      return `Agent completed task ${String(data["taskId"] ?? "").slice(0, 8)}`;
    case "agent.stuck":
      return `Agent stuck: ${String(data["reason"] ?? "")}`;
    case "agent.message":
      return `Agent: ${String(data["message"] ?? "").slice(0, 120)}`;
    case "ci.failed":
      return "CI failed";
    case "ci.passed":
      return "CI passed";
    case "pr.created":
      return `PR created for task ${String(data["taskId"] ?? "").slice(0, 8)}`;
    case "pr.merged":
      return `PR merged for task ${String(data["taskId"] ?? "").slice(0, 8)}`;
    default:
      return eventName;
  }
}
