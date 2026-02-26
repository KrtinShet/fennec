import type { ParsedAgentMessage } from "../../lib/types.js";
import { formatTimestamp } from "../../lib/format.js";
import { CollapsibleBlock, Badge, ProgressBar } from "../ui/index.js";

/* ─── Props ──────────────────────────────────────────────── */

interface AgentMessageBlockProps {
  message: ParsedAgentMessage;
  isLast: boolean;
}

/* ─── Inline text renderer ───────────────────────────────── */

function renderInlineText(text: string) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        const isBullet = line.trimStart().startsWith("- ");
        const processed = line
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/`(.+?)`/g, '<code class="rounded bg-charcoal-50/30 px-1 py-0.5 text-teal-300 text-[11px] font-mono">$1</code>');

        return (
          <p
            key={i}
            className={`text-xs leading-relaxed text-cream-300 ${isBullet ? "pl-3" : ""}`}
            dangerouslySetInnerHTML={{ __html: processed }}
          />
        );
      })}
    </div>
  );
}

/* ─── Status parser ──────────────────────────────────────── */

function parseStatusProgress(content: string): { current: number; total: number; label: string } | null {
  const match = content.match(/Step (\d+) of (\d+):?\s*(.*)/i);
  if (!match) return null;
  return {
    current: Number(match[1]),
    total: Number(match[2]),
    label: match[3]?.trim() ?? "",
  };
}

/* ─── AgentMessageBlock ──────────────────────────────────── */

export function AgentMessageBlock({ message, isLast }: AgentMessageBlockProps) {
  const ts = formatTimestamp(message.timestamp);

  switch (message.type) {
    case "text":
      return (
        <div className="flex items-start justify-between gap-2 px-4 py-2">
          <div className="min-w-0 flex-1">{renderInlineText(message.content)}</div>
          <span className="shrink-0 font-mono text-[10px] text-cream-500/40 pt-0.5">{ts}</span>
        </div>
      );

    case "tool-call":
      return (
        <CollapsibleBlock
          title={message.toolName ?? "Tool Call"}
          badge={<Badge variant="muted" size="sm">tool</Badge>}
          defaultOpen={isLast}
          className="mx-2 my-1"
        >
          <pre className="whitespace-pre-wrap break-all font-mono text-[11px] text-cream-400/80 max-h-60 overflow-y-auto">
            {message.content}
          </pre>
        </CollapsibleBlock>
      );

    case "tool-result":
      return (
        <div className="mx-2 my-1 rounded-lg border border-teal-500/15 overflow-hidden">
          <div className="flex items-center gap-2 bg-teal-900/10 px-3 py-2 text-xs font-medium text-teal-300">
            <span>{message.toolName ?? "Result"}</span>
            <Badge variant="teal" size="sm">result</Badge>
          </div>
          <div className="border-t border-teal-500/10 px-3 py-2">
            <pre className="whitespace-pre-wrap break-all font-mono text-[11px] text-cream-400/80 max-h-60 overflow-y-auto">
              {message.content}
            </pre>
          </div>
        </div>
      );

    case "error":
      return (
        <div className="mx-2 my-1 flex items-start justify-between gap-2 rounded-lg border border-fennec-red-900/50 bg-fennec-red-900/10 p-3">
          <div className="flex items-start gap-2 min-w-0">
            <span className="shrink-0 text-fennec-red-400 text-xs font-bold mt-px">&#x2715;</span>
            <p className="text-xs font-medium text-fennec-red-300">{message.content}</p>
          </div>
          <span className="shrink-0 font-mono text-[10px] text-fennec-red-500/50">{ts}</span>
        </div>
      );

    case "status": {
      const progress = parseStatusProgress(message.content);
      if (progress) {
        const pct = Math.round((progress.current / progress.total) * 100);
        return (
          <div className="mx-4 my-2 space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-teal-400">
              <span className="font-mono tabular-nums text-teal-300">
                {progress.current}/{progress.total}
              </span>
              {progress.label && <span className="text-cream-500">{progress.label}</span>}
            </div>
            <ProgressBar value={pct} />
          </div>
        );
      }
      return (
        <div className="mx-4 my-2 text-xs text-teal-400">
          {message.content}
        </div>
      );
    }

    default:
      return null;
  }
}
