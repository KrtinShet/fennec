"use client";

import type { PRListItem } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function extractPRNumber(url: string): string {
  const match = url.match(/\/pull\/(\d+)/);
  return match ? `#${match[1]}` : url;
}

interface PRCardProps {
  pr: PRListItem;
  isSelected: boolean;
  onClick: () => void;
}

export function PRCard({ pr, isSelected, onClick }: PRCardProps) {
  const allDone = pr.taskCount > 0 && pr.completedTasks === pr.taskCount;
  const hasFailed = pr.failedTasks > 0;

  return (
    <Card
      hover
      className={`p-4 ${isSelected ? "border-teal-500/50 bg-bg-elevated" : ""}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-text-primary">
            {pr.groupTitle}
          </h3>
          <div className="mt-1 flex items-center gap-2">
            <a
              href={pr.prUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-teal-400 hover:text-teal-300 hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {extractPRNumber(pr.prUrl)}
            </a>
            <span className="text-[11px] text-text-muted">
              {timeAgo(pr.createdAt)}
            </span>
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2">
          {hasFailed ? (
            <Badge variant="red">{pr.failedTasks} failed</Badge>
          ) : allDone ? (
            <Badge variant="teal" dot>All done</Badge>
          ) : (
            <Badge variant="muted">
              {pr.completedTasks}/{pr.taskCount} tasks
            </Badge>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-3 text-[11px] text-text-muted">
        <span className="font-mono tabular-nums">
          {pr.taskCount} task{pr.taskCount !== 1 ? "s" : ""}
        </span>
        {parseFloat(pr.totalCost) > 0 && (
          <span className="font-mono tabular-nums">
            ${parseFloat(pr.totalCost).toFixed(2)}
          </span>
        )}
      </div>
    </Card>
  );
}
