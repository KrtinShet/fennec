"use client";

import { use } from "react";
import Link from "next/link";
import { useMission } from "@/hooks/use-queries";
import { Card, SectionHeader, EmptyState, Button } from "@/components/ui";
import { MissionHeader } from "@/components/views/missions/mission-header";
import { MissionProgress } from "@/components/views/missions/mission-progress";
import { MilestoneTimeline } from "@/components/views/missions/milestone-timeline";
import { ValidationResult } from "@/components/views/missions/validation-result";
import { relativeTime } from "@/lib/format";

export default function MissionDetailPage({
  params,
}: {
  params: Promise<{ id: string; missionId: string }>;
}) {
  const { id, missionId } = use(params);
  const { data: mission, isLoading } = useMission(missionId);

  if (isLoading || !mission) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <EmptyState
          title="Loading mission..."
          description="Fetching mission data from the daemon"
        />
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
                  <div key={event.id} className="flex items-start gap-3 px-4 py-2.5">
                    <span className="mt-0.5 shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums">
                      {relativeTime(event.createdAt)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-medium text-text-secondary">
                        {event.type}
                      </span>
                      {Object.keys(event.payload).length > 0 && (
                        <pre className="mt-0.5 font-mono text-[10px] text-text-muted/60 truncate">
                          {JSON.stringify(event.payload)}
                        </pre>
                      )}
                    </div>
                  </div>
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
