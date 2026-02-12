"use client";

import {
  Sprint,
  SPRINT_STATUS_LABELS,
  SPRINT_STATUS_COLORS,
} from "@/types/sprint";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface SprintCardProps {
  sprint: Sprint;
  onClick: (sprint: Sprint) => void;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "TBD";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function SprintCard({ sprint, onClick }: SprintCardProps) {
  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-shadow"
      onClick={() => onClick(sprint)}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base truncate">{sprint.name}</CardTitle>
          <Badge
            className={SPRINT_STATUS_COLORS[sprint.status]}
            variant="secondary"
          >
            {SPRINT_STATUS_LABELS[sprint.status]}
          </Badge>
        </div>
        {sprint.goal && (
          <CardDescription className="line-clamp-2">
            {sprint.goal}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {formatDate(sprint.start_date)} — {formatDate(sprint.end_date)}
          </span>
          {sprint.task_count !== undefined && (
            <Badge variant="outline" className="text-[10px]">
              {sprint.task_count} task{sprint.task_count !== 1 ? "s" : ""}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
