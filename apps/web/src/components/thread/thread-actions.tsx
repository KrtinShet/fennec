"use client";

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import {
  Square,
  CheckCircle2,
  Terminal,
  GitPullRequest,
  FileDiff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ThreadStatus } from "@/hooks/use-thread-stream";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ThreadActionsProps {
  threadId: string;
  threadStatus: ThreadStatus;
  prUrl?: string | null;
  onStop?: () => void;
  onMarkComplete?: () => void;
  onToggleTerminal?: () => void;
  onViewDiff?: () => void;
  terminalOpen?: boolean;
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ThreadActions({
  threadId: _threadId,
  threadStatus,
  prUrl,
  onStop,
  onMarkComplete,
  onToggleTerminal,
  onViewDiff,
  terminalOpen,
  className,
}: ThreadActionsProps) {
  const [confirmingStop, setConfirmingStop] = useState(false);

  const isActive = threadStatus === "booting" || threadStatus === "working";

  const handleStopClick = useCallback(() => {
    if (confirmingStop) {
      onStop?.();
      setConfirmingStop(false);
    } else {
      setConfirmingStop(true);
      // Auto-dismiss after 3s
      setTimeout(() => setConfirmingStop(false), 3000);
    }
  }, [confirmingStop, onStop]);

  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      {/* Stop */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleStopClick}
            disabled={!isActive}
            className={cn(
              "h-7 w-7 p-0",
              confirmingStop &&
                "text-red-400 bg-red-500/10 hover:bg-red-500/20",
            )}
          >
            <Square
              className={cn(
                "h-3.5 w-3.5",
                confirmingStop ? "fill-red-400" : "",
              )}
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {confirmingStop ? "Click again to confirm stop" : "Stop agent"}
        </TooltipContent>
      </Tooltip>

      {/* Mark Complete */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            onClick={onMarkComplete}
            disabled={!isActive && threadStatus !== "awaiting_input"}
            className="h-7 w-7 p-0"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Mark complete</TooltipContent>
      </Tooltip>

      {/* Terminal */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleTerminal}
            className={cn(
              "h-7 w-7 p-0",
              terminalOpen && "text-[#FF6B2B] bg-[#FF6B2B]/10",
            )}
          >
            <Terminal className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {terminalOpen ? "Close terminal" : "Open terminal"}
        </TooltipContent>
      </Tooltip>

      {/* View Diff */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            onClick={onViewDiff}
            className="h-7 w-7 p-0"
          >
            <FileDiff className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">View diff</TooltipContent>
      </Tooltip>

      {/* Open PR */}
      {prUrl && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="sm" asChild className="h-7 w-7 p-0">
              <a href={prUrl} target="_blank" rel="noopener noreferrer">
                <GitPullRequest className="h-3.5 w-3.5" />
              </a>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Open pull request</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
