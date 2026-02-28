"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { CycleTimeStats } from "@/lib/types";
import { Card, SectionHeader, Metric, Skeleton, EmptyState } from "@/components/ui";

function formatDuration(ms: number | null): string {
  if (ms === null) return "--";
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSec = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remainingSec}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

interface CycleTimeAnalysisProps {
  data: CycleTimeStats | undefined;
  isLoading: boolean;
}

export function CycleTimeAnalysis({ data, isLoading }: CycleTimeAnalysisProps) {
  if (isLoading) {
    return (
      <Card className="p-4">
        <SectionHeader title="Cycle Time Analysis" />
        <div className="mt-4 space-y-4">
          <div className="flex gap-6">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-16 w-28" />
            ))}
          </div>
          <Skeleton className="h-48 w-full" />
        </div>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card className="p-4">
        <SectionHeader title="Cycle Time Analysis" />
        <EmptyState title="No cycle time data" description="Metrics appear after tasks complete their lifecycle" />
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <SectionHeader title="Cycle Time Analysis" />
      <div className="mt-4 space-y-6">
        {/* Percentile stats */}
        <div className="flex flex-wrap gap-6">
          <Metric label="P50" value={formatDuration(data.p50Ms)} accent="teal" />
          <Metric label="P75" value={formatDuration(data.p75Ms)} />
          <Metric label="P90" value={formatDuration(data.p90Ms)} />
          <Metric label="P95" value={formatDuration(data.p95Ms)} accent="red" />
        </div>

        {/* Bucket distribution */}
        {data.buckets.length > 0 && (
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.buckets}>
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#8a8a82", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#8a8a82", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#2a2a25",
                    border: "1px solid rgba(90, 90, 82, 0.4)",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "#d4d0c8",
                  }}
                />
                <Bar dataKey="count" fill="#41c8cc" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}
