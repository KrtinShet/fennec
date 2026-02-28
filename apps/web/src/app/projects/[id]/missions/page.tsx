"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMissions } from "@/hooks/use-queries";
import { Pill, EmptyState, SectionHeader, Button } from "@/components/ui";
import { MissionCard } from "@/components/views/missions/mission-card";
import type { Mission, MissionStatus } from "@/lib/types";

const STATUS_FILTERS: Array<{ label: string; value: MissionStatus | "all" }> = [
  { label: "All", value: "all" },
  { label: "Executing", value: "executing" },
  { label: "Planning", value: "planning" },
  { label: "Completed", value: "completed" },
  { label: "Failed", value: "failed" },
  { label: "Paused", value: "paused" },
];

export default function MissionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<MissionStatus | "all">("all");

  const queryParams = statusFilter === "all"
    ? { projectId: id }
    : { projectId: id, status: statusFilter };
  const { data: missions = [], isLoading } = useMissions(queryParams);

  function handleMissionClick(mission: Mission) {
    router.push(`/projects/${id}/missions/${mission.id}`);
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <SectionHeader title="Missions" count={missions.length} />
          <Link href={`/projects/${id}/decompose`}>
            <Button size="sm" variant="secondary">
              New Mission
            </Button>
          </Link>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <Pill
              key={f.value}
              active={statusFilter === f.value}
              onClick={() => setStatusFilter(f.value)}
            >
              {f.label}
            </Pill>
          ))}
        </div>

        {/* Mission grid */}
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-40 animate-pulse rounded-xl bg-charcoal-200 border border-charcoal-50/20"
              />
            ))}
          </div>
        ) : missions.length === 0 ? (
          <EmptyState
            title="No missions yet"
            description={
              statusFilter === "all"
                ? "Create a mission by decomposing your intent into tasks."
                : `No missions with status "${statusFilter}" found.`
            }
            action={
              statusFilter === "all" ? (
                <Link href={`/projects/${id}/decompose`}>
                  <Button size="sm" variant="secondary">
                    Decompose Intent
                  </Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {missions.map((mission) => (
              <MissionCard
                key={mission.id}
                mission={mission}
                onClick={handleMissionClick}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
