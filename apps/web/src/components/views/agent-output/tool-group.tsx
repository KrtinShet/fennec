"use client";

import type { ParsedMessage } from "@/lib/types.js";
import { Badge, CollapsibleBlock } from "@/components/ui/index.js";
import { ReadRenderer } from "./read-renderer.js";
import { EditRenderer } from "./edit-renderer.js";
import { BashRenderer } from "./bash-renderer.js";
import { WriteRenderer } from "./write-renderer.js";
import { SearchRenderer } from "./search-renderer.js";

interface ToolGroupProps {
  pairs: Array<{ use: ParsedMessage; result?: ParsedMessage }>;
}

function getToolSummary(pairs: ToolGroupProps["pairs"]): string {
  const counts: Record<string, number> = {};
  for (const pair of pairs) {
    const name = normalizeToolName(pair.use.toolName ?? "tool");
    counts[name] = (counts[name] ?? 0) + 1;
  }

  return Object.entries(counts)
    .map(([name, count]) => {
      if (name === "Read" || name === "Glob") return `Read ${count} file${count !== 1 ? "s" : ""}`;
      if (name === "Edit") return `Edited ${count} file${count !== 1 ? "s" : ""}`;
      if (name === "Write") return `Wrote ${count} file${count !== 1 ? "s" : ""}`;
      if (name === "Bash") return `Ran ${count} command${count !== 1 ? "s" : ""}`;
      if (name === "Grep") return `Searched ${count} time${count !== 1 ? "s" : ""}`;
      return `${name} x${count}`;
    })
    .join(", ");
}

function normalizeToolName(name: string): string {
  const lower = name.toLowerCase();
  if (lower === "read" || lower === "read_file") return "Read";
  if (lower === "glob" || lower === "list_files") return "Glob";
  if (lower === "edit" || lower === "edit_file") return "Edit";
  if (lower === "write" || lower === "write_file" || lower === "write_to_file") return "Write";
  if (lower === "bash" || lower === "execute_command" || lower === "run_command") return "Bash";
  if (lower === "grep" || lower === "search" || lower === "search_files") return "Grep";
  return name;
}

function ToolCard({ use, result }: { use: ParsedMessage; result?: ParsedMessage }) {
  const toolName = normalizeToolName(use.toolName ?? "tool");
  // For tool_use, render the call. For tool_result, render the output.
  // We show both in a single card.
  const msg = result ?? use;

  switch (toolName) {
    case "Read":
    case "Glob":
      return <ReadRenderer message={result ?? use} />;
    case "Edit":
      return (
        <div className="space-y-1.5">
          <EditRenderer message={use} />
          {result && <EditRenderer message={result} />}
        </div>
      );
    case "Bash":
      return <BashRenderer message={result ?? use} />;
    case "Write":
      return <WriteRenderer message={use} />;
    case "Grep":
      return <SearchRenderer message={msg} />;
    default:
      return (
        <div className="rounded-lg border border-charcoal-50/20 px-3 py-2">
          <div className="flex items-center gap-2">
            <Badge variant="muted" size="sm">{use.toolName ?? "tool"}</Badge>
            {use.filePath && <span className="truncate font-mono text-[11px] text-cream-400">{use.filePath}</span>}
          </div>
          {result && result.content && (
            <pre className="mt-1.5 max-h-[100px] overflow-auto font-mono text-[10px] text-cream-500/50 whitespace-pre-wrap">
              {result.content.slice(0, 500)}
            </pre>
          )}
        </div>
      );
  }
}

export function ToolGroup({ pairs }: ToolGroupProps) {
  const summary = getToolSummary(pairs);

  if (pairs.length === 1) {
    // Single tool call: render directly without collapsible wrapper
    const pair = pairs[0]!;
    return (
      <div className="my-1">
        <ToolCard use={pair.use} result={pair.result} />
      </div>
    );
  }

  return (
    <CollapsibleBlock
      title={summary}
      badge={<Badge variant="muted" size="sm">{pairs.length}</Badge>}
    >
      <div className="space-y-2">
        {pairs.map((pair, i) => (
          <ToolCard key={i} use={pair.use} result={pair.result} />
        ))}
      </div>
    </CollapsibleBlock>
  );
}
