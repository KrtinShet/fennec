"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { VelocityTrendPoint } from "@/lib/types";
import { Card, SectionHeader, Skeleton, EmptyState } from "@/components/ui";

interface VelocityTrendChartProps {
  data: VelocityTrendPoint[] | undefined;
  isLoading: boolean;
}

export function VelocityTrendChart({ data, isLoading }: VelocityTrendChartProps) {
  if (isLoading) {
    return (
      <Card className="p-4">
        <SectionHeader title="Velocity Trend" />
        <Skeleton className="mt-4 h-56 w-full" />
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card className="p-4">
        <SectionHeader title="Velocity Trend" />
        <EmptyState title="No velocity data" description="Trends will appear as tasks are created and completed" />
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <SectionHeader title="Velocity Trend" />
      <div className="mt-4 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#d4d0c8" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#d4d0c8" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="completedGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#41c8cc" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#41c8cc" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="failedGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#e0503a" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#e0503a" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="date"
              tick={{ fill: "#8a8a82", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: string) => {
                const d = new Date(v);
                return `${d.getMonth() + 1}/${d.getDate()}`;
              }}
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
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
            <Area
              type="monotone"
              dataKey="created"
              stroke="#d4d0c8"
              strokeWidth={1.5}
              fill="url(#createdGrad)"
            />
            <Area
              type="monotone"
              dataKey="completed"
              stroke="#41c8cc"
              strokeWidth={2}
              fill="url(#completedGrad)"
            />
            <Area
              type="monotone"
              dataKey="failed"
              stroke="#e0503a"
              strokeWidth={1.5}
              fill="url(#failedGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
