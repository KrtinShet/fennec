"use client";

import type { ChatMessage } from "@/lib/types";
import { ToolCallCard } from "./tool-call-card";
import { EditTool } from "./edit-tool";
import { BashTool } from "./bash-tool";
import { ReadTool } from "./read-tool";
import { WriteTool } from "./write-tool";
import { EntityCard, parseEntityCreation } from "./entity-card";

interface ToolRendererProps {
  message: ChatMessage;
  defaultOpen?: boolean;
}

function parseToolData(message: ChatMessage) {
  const toolName = message.toolName ?? "unknown";
  let input: Record<string, unknown> = {};
  let output: string | undefined;

  try {
    const parsed = JSON.parse(message.content) as Record<string, unknown>;
    input = (parsed["input"] as Record<string, unknown>) ?? parsed;
    output = parsed["output"] as string | undefined;
  } catch {
    output = message.content;
  }

  return { toolName: toolName.toLowerCase(), input, output };
}

export function ToolRenderer({ message, defaultOpen = false }: ToolRendererProps) {
  const { toolName, input, output } = parseToolData(message);

  // Check for Fennec entity creation tool results
  if (message.role === "tool_result" && message.toolName) {
    const entity = parseEntityCreation(message.toolName, message.content);
    if (entity) {
      return (
        <EntityCard
          entityType={entity.entityType}
          title={entity.title}
          entityId={entity.entityId}
          projectId={entity.projectId}
        />
      );
    }
  }

  // Check for fennec tool_use calls — render with fennec-specific styling
  if (message.role === "tool_use" && toolName.startsWith("fennec_")) {
    return (
      <ToolCallCard
        toolName={message.toolName ?? "Fennec"}
        summary={<span className="font-mono truncate text-amber-400/70">{formatFennecToolSummary(toolName, input)}</span>}
        defaultOpen={defaultOpen}
      >
        <pre className="max-h-60 overflow-auto p-3 text-xs font-mono text-text-secondary whitespace-pre-wrap">
          {message.content}
        </pre>
      </ToolCallCard>
    );
  }

  switch (toolName) {
    case "edit":
    case "edit_file":
      return <EditTool input={input} defaultOpen={defaultOpen} />;

    case "bash":
    case "execute_command":
      return <BashTool input={input} output={output} defaultOpen={defaultOpen} />;

    case "read":
    case "read_file":
      return <ReadTool input={input} output={output} defaultOpen={defaultOpen} />;

    case "write":
    case "write_file":
    case "create_file":
      return <WriteTool input={input} defaultOpen={defaultOpen} />;

    default:
      return (
        <ToolCallCard
          toolName={message.toolName ?? "Tool"}
          summary={<span className="font-mono truncate">{message.toolCallId ?? ""}</span>}
          defaultOpen={defaultOpen}
        >
          <pre className="max-h-60 overflow-auto p-3 text-xs font-mono text-text-secondary whitespace-pre-wrap">
            {message.content}
          </pre>
        </ToolCallCard>
      );
  }
}

function formatFennecToolSummary(toolName: string, input: Record<string, unknown>): string {
  const title = input["title"] as string | undefined;
  if (title) return title;
  const query = input["query"] as string | undefined;
  if (query) return query;
  return toolName.replace(/^fennec_/, "").replace(/_/g, " ");
}
