"use client";

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import {
  Pencil,
  Check,
  X,
  Lock,
  Unlock,
  GitBranch,
  GitCommitHorizontal,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ThreadStatusIndicator } from "./thread-status-indicator";
import { ThreadActions } from "./thread-actions";
import { AgentSelector, AGENT_OPTIONS } from "./agent-selector";
import { PrLink, NoPrLink } from "./pr-link";
import { useGetPRForThread } from "@/api/thread";
import type { ThreadStatus } from "@/hooks/use-thread-stream";
import type { ConnectionStatus } from "@/lib/websocket";
import type { AgentType } from "@/types/chat";

// ─── Types ────────────────────────────────────────────────────────────────────

interface LockInfo {
  lockedBy: string;
  lockType: "local" | "cloud";
  lockedAt: string;
  isOwnLock?: boolean;
}

interface GitInfo {
  branch?: string;
  commitHash?: string;
  commitMessage?: string;
  repoUrl?: string;
}

interface ModelInfo {
  name: string;
  provider?: string;
}

interface ThreadHeaderProps {
  threadId: string;
  title: string;
  onTitleSave: (title: string) => void;
  threadStatus: ThreadStatus;
  connectionStatus: ConnectionStatus;
  lockInfo?: LockInfo | null;
  gitInfo?: GitInfo | null;
  modelInfo?: ModelInfo | null;
  agentType?: AgentType | null;
  onAgentTypeChange?: (agentType: AgentType) => void;
  onToggleTerminal?: () => void;
  terminalOpen?: boolean;
  onStop?: () => void;
  onMarkComplete?: () => void;
  onUnlock?: () => void;
  className?: string;
}

// ─── Editable Title ───────────────────────────────────────────────────────────

function EditableTitle({
  title,
  onSave,
}: {
  title: string;
  onSave: (t: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(title);

  const handleSave = () => {
    const trimmed = value.trim();
    if (trimmed && trimmed !== title) onSave(trimmed);
    else setValue(title);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSave();
            if (e.key === "Escape") {
              setValue(title);
              setEditing(false);
            }
          }}
          onBlur={handleSave}
          className="bg-muted/50 border border-border/60 rounded-md px-2 py-0.5 text-sm font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring/40 min-w-[180px]"
        />
        <button
          onClick={handleSave}
          className="flex h-5 w-5 items-center justify-center rounded text-emerald-400 hover:bg-emerald-500/10 transition-colors"
        >
          <Check className="h-3 w-3" />
        </button>
        <button
          onClick={() => {
            setValue(title);
            setEditing(false);
          }}
          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted transition-colors"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => {
        setValue(title);
        setEditing(true);
      }}
      className="group flex items-center gap-1 text-sm font-semibold text-foreground hover:text-foreground/80 transition-colors truncate max-w-[240px]"
    >
      <span className="truncate">{title}</span>
      <Pencil className="h-2.5 w-2.5 text-muted-foreground/30 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
    </button>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ThreadHeader({
  threadId,
  title,
  onTitleSave,
  threadStatus,
  connectionStatus,
  lockInfo,
  gitInfo,
  modelInfo,
  agentType,
  onAgentTypeChange,
  onToggleTerminal,
  terminalOpen,
  onStop,
  onMarkComplete,
  onUnlock,
  className,
}: ThreadHeaderProps) {
  const handleStop = useCallback(() => {
    onStop?.();
  }, [onStop]);

  const { pr, prLoading } = useGetPRForThread(threadId);

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn(
          "flex items-center gap-2 px-4 py-2 border-b border-border/30 bg-card/30 backdrop-blur-sm shrink-0",
          className,
        )}
      >
        {/* ── Left: Title + Status ──────────────────────────────────── */}
        <EditableTitle title={title} onSave={onTitleSave} />
        <ThreadStatusIndicator status={threadStatus} />

        {/* ── PR Link ───────────────────────────────────────────────── */}
        {!prLoading &&
          (pr ? (
            <PrLink
              prNumber={pr.prNumber}
              title={pr.title}
              htmlUrl={pr.htmlUrl}
              state={pr.state}
              draft={pr.draft}
              diffStats={pr.diffStats}
            />
          ) : (
            <NoPrLink />
          ))}

        {/* ── Lock indicator ─────────────────────────────────────────── */}
        {lockInfo && (
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-1 text-[10px] text-amber-400/80">
                <Lock className="h-3 w-3" />
                <span className="hidden md:inline">Locked</span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              <p className="font-medium">
                {lockInfo.lockType === "local"
                  ? "Locked by CLI session"
                  : `Locked by ${lockInfo.lockedBy}`}
              </p>
              <p className="text-muted-foreground mt-0.5">
                Since{" "}
                {new Date(lockInfo.lockedAt).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
              {lockInfo.isOwnLock && onUnlock && (
                <button
                  onClick={onUnlock}
                  className="mt-1 flex items-center gap-1 text-amber-400 hover:text-amber-300 transition-colors"
                >
                  <Unlock className="h-3 w-3" />
                  Unlock
                </button>
              )}
            </TooltipContent>
          </Tooltip>
        )}

        {/* ── Git info ───────────────────────────────────────────────── */}
        {gitInfo?.branch && (
          <div className="hidden lg:flex items-center gap-2 text-[10px] text-muted-foreground/60">
            <div className="flex items-center gap-1">
              <GitBranch className="h-3 w-3" />
              {gitInfo.repoUrl ? (
                <a
                  href={`${gitInfo.repoUrl}/tree/${gitInfo.branch}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors font-mono"
                >
                  {gitInfo.branch}
                </a>
              ) : (
                <span className="font-mono">{gitInfo.branch}</span>
              )}
            </div>
            {gitInfo.commitHash && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1">
                    <GitCommitHorizontal className="h-3 w-3" />
                    {gitInfo.repoUrl ? (
                      <a
                        href={`${gitInfo.repoUrl}/commit/${gitInfo.commitHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-foreground transition-colors font-mono"
                      >
                        {gitInfo.commitHash.slice(0, 7)}
                      </a>
                    ) : (
                      <span className="font-mono">
                        {gitInfo.commitHash.slice(0, 7)}
                      </span>
                    )}
                  </div>
                </TooltipTrigger>
                {gitInfo.commitMessage && (
                  <TooltipContent side="bottom" className="max-w-[300px]">
                    <p className="text-xs">{gitInfo.commitMessage}</p>
                  </TooltipContent>
                )}
              </Tooltip>
            )}
          </div>
        )}

        {/* ── Spacer ─────────────────────────────────────────────────── */}
        <div className="flex-1" />

        {/* ── Agent type ──────────────────────────────────────────────── */}
        {agentType && (
          <div className="hidden md:flex items-center">
            {onAgentTypeChange && threadStatus !== "working" ? (
              <AgentSelector
                value={agentType}
                onValueChange={onAgentTypeChange}
                className="h-6 text-[10px] w-[110px] border-border/30"
              />
            ) : (
              <span className="text-[10px] text-muted-foreground/60 font-medium">
                {AGENT_OPTIONS.find((a) => a.value === agentType)?.label ??
                  agentType}
              </span>
            )}
          </div>
        )}

        {/* ── Model info ──────────────────────────────────────────────── */}
        {modelInfo && (
          <div className="hidden md:flex items-center gap-1 text-[10px] text-muted-foreground/40">
            <span>{modelInfo.name}</span>
            {modelInfo.provider && (
              <>
                <span className="text-border/60">·</span>
                <span>{modelInfo.provider}</span>
              </>
            )}
          </div>
        )}

        {/* ── Connection status dot ──────────────────────────────────── */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full shrink-0",
                connectionStatus === "connected" && "bg-emerald-400",
                connectionStatus === "connecting" &&
                  "bg-yellow-400 animate-pulse",
                connectionStatus === "reconnecting" &&
                  "bg-yellow-400 animate-pulse",
                connectionStatus === "disconnected" && "bg-muted-foreground/30",
                connectionStatus === "error" && "bg-red-400",
              )}
            />
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span className="capitalize">{connectionStatus}</span>
          </TooltipContent>
        </Tooltip>

        {/* ── Action buttons ──────────────────────────────────────────── */}
        <ThreadActions
          threadId={threadId}
          threadStatus={threadStatus}
          onStop={handleStop}
          onMarkComplete={onMarkComplete}
          onToggleTerminal={onToggleTerminal}
          terminalOpen={terminalOpen}
        />
      </div>
    </TooltipProvider>
  );
}
