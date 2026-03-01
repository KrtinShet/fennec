"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMission } from "@/hooks/use-queries";
import { Card, SectionHeader, EmptyState, Button, Skeleton } from "@/components/ui";
import { MissionHeader } from "@/components/views/missions/mission-header";
import { MissionProgress } from "@/components/views/missions/mission-progress";
import { MilestoneTimeline } from "@/components/views/missions/milestone-timeline";
import { ValidationResult } from "@/components/views/missions/validation-result";
import { relativeTime } from "@/lib/format";

/* ─── Human-readable event label map ──────────────────────── */

const EVENT_LABELS: Record<string, string> = {
  "mission.started": "Mission started",
  "mission.completed": "Mission completed",
  "mission.failed": "Mission failed",
  "mission.paused": "Mission paused",
  "milestone.started": "Milestone started",
  "milestone.completed": "Milestone completed",
  "milestone.failed": "Milestone validation failed",
  "task.started": "Task started",
  "task.completed": "Task completed",
  "task.failed": "Task failed",
  "agent.spawned": "Agent spawned",
  "agent.finished": "Agent finished",
  "validation.passed": "Validation passed",
  "validation.failed": "Validation failed",
};

function humanEventType(type: string): string {
  return EVENT_LABELS[type] ?? type.replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function PayloadSummary({ payload }: { payload: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);
  const keys = Object.keys(payload);
  if (keys.length === 0) return null;

  // Pick a few meaningful top-level fields to show inline
  const inline = keys
    .filter((k) => ["taskId", "milestoneIndex", "status", "error"].includes(k))
    .slice(0, 3)
    .map((k) => {
      const v = payload[k];
      const display = typeof v === "string" && v.length > 20 ? `${v.slice(0, 8)}…` : String(v);
      return `${k}: ${display}`;
    })
    .join(" · ");

  return (
    <div className="mt-0.5">
      {inline && (
        <span className="text-xs text-text-muted/60">{inline}</span>
      )}
      <button
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className="ml-2 text-[10px] text-text-muted/40 hover:text-text-muted transition-colors cursor-pointer"
      >
        {open ? "hide" : "details"}
      </button>
      {open && (
        <div className="mt-1 rounded bg-bg-sunken px-2 py-1.5">
          {keys.map((k) => (
            <div key={k} className="flex gap-2 text-[11px]">
              <span className="text-text-muted/50 shrink-0">{k}</span>
              <span className="font-mono text-text-muted truncate">{String(payload[k])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MissionEventRow({ event }: { event: { id: string; type: string; payload: Record<string, unknown>; createdAt: string } }) {
  return (
    <div className="flex items-start gap-3 px-4 py-2.5">
      <span className="mt-0.5 shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums w-16">
        {relativeTime(event.createdAt)}
      </span>
      <div className="flex-1 min-w-0">
        <span className="text-xs font-medium text-text-secondary">
          {humanEventType(event.type)}
        </span>
        <PayloadSummary payload={event.payload} />
      </div>
    </div>
  );
}

export default function MissionDetailPage({
  params,
}: {
  params: Promise<{ id: string; missionId: string }>;
}) {
  const { id, missionId } = use(params);
  const { data: mission, isLoading } = useMission(missionId);

  if (isLoading || !mission) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  // Find the current milestone that has a validation result to show
  const currentValidation = mission.milestones.find(
    (m) => m.validationResult !== null && (m.status === "failed" || m.status === "passed"),
  );

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
        {/* Back link */}
        <Link
          href={`/projects/${id}/missions`}
          className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-secondary transition-colors"
        >
          &larr; Back to Missions
        </Link>

        {/* Header */}
        <Card className="px-5 py-5">
          <MissionHeader mission={mission} />
        </Card>

        {/* Progress + Milestones */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Progress */}
          <Card className="px-5 py-5">
            <SectionHeader title="Progress" />
            <div className="mt-4">
              {mission.progress ? (
                <MissionProgress progress={mission.progress} />
              ) : (
                <p className="text-xs text-text-muted">No progress data available yet.</p>
              )}
            </div>
          </Card>

          {/* Milestones */}
          <Card className="px-5 py-5">
            <SectionHeader title="Milestones" count={mission.milestones.length} />
            <div className="mt-4">
              <MilestoneTimeline milestones={mission.milestones} />
            </div>
          </Card>
        </div>

        {/* Validation result (most recent) */}
        {currentValidation?.validationResult && (
          <section>
            <SectionHeader title={`Validation: ${currentValidation.title}`} />
            <Card className="mt-3 px-5 py-5">
              <ValidationResult result={currentValidation.validationResult} />
            </Card>
          </section>
        )}

        {/* Event Log */}
        <section>
          <SectionHeader title="Event Log" count={mission.events.length} />
          <Card className="mt-3 overflow-hidden">
            {mission.events.length === 0 ? (
              <div className="px-5 py-8">
                <EmptyState
                  title="No events yet"
                  description="Events will appear here as the mission executes"
                />
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto divide-y divide-border-subtle">
                {mission.events.map((event) => (
                  <MissionEventRow key={event.id} event={event} />
                ))}
              </div>
            )}
          </Card>
        </section>

        {/* Actions placeholder */}
        <div className="flex items-center gap-2">
          <Link href={`/projects/${id}/missions`}>
            <Button size="sm" variant="ghost">
              &larr; All Missions
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
