"use client";

import { useState, useCallback } from "react";
import {
  Terminal,
  Copy,
  Check,
  ChevronRight,
  ChevronDown,
  Bot,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface PullCommandCardProps {
  type: "task" | "sprint";
  id: string;
  agentName?: string;
}

export function PullCommandCard({
  type: _type,
  id,
  agentName = "Claude Code",
}: PullCommandCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const command = `fennec pull ${id}`;

  const handleCopy = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(command);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Fallback for environments without clipboard API
        const textarea = document.createElement("textarea");
        textarea.value = command;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    },
    [command],
  );

  return (
    <Card className="border-border/30 bg-card/50 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-4 py-3 text-left hover:bg-muted/20 transition-colors"
      >
        {expanded ? (
          <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
        )}
        <Terminal className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span className="text-xs font-medium text-foreground/90 flex-1">
          Pull to local
        </span>
        <Badge
          variant="outline"
          className="text-[9px] px-1.5 py-0 rounded-full border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
        >
          Ready
        </Badge>
      </button>

      {expanded && (
        <CardContent className="px-4 pb-3 pt-0 space-y-2.5 animate-fade-in">
          {/* Command line */}
          <div className="flex items-center gap-2 rounded-lg border border-border/30 bg-background px-3 py-2">
            <span className="text-[11px] text-muted-foreground/60 select-none shrink-0">
              $
            </span>
            <code className="text-[11px] font-mono text-emerald-400 flex-1 select-all">
              {command}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition-all",
                copied
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-muted/40 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          </div>

          {/* Agent info */}
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Bot className="h-3 w-3" />
              Opens with {agentName}
            </span>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

/** Compact inline version for action cards */
export function PullCommandInline({
  type: _type,
  id,
}: {
  type: "task" | "sprint";
  id: string;
}) {
  const [copied, setCopied] = useState(false);
  const command = `fennec pull ${id}`;

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = command;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [command]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all border",
        copied
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          : "border-border/40 bg-muted/30 text-muted-foreground hover:bg-muted/50 hover:text-foreground",
      )}
    >
      <Terminal className="h-3 w-3" />
      {copied ? (
        <>
          <Check className="h-3 w-3" />
          Copied!
        </>
      ) : (
        <>
          <code className="font-mono">fennec pull</code>
          <Copy className="h-3 w-3 ml-0.5" />
        </>
      )}
    </button>
  );
}
