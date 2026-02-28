"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { DashboardMetrics } from "@/lib/types";
import { Card, SectionHeader, Skeleton, EmptyState } from "@/components/ui";

const STATUS_COLORS: Record<string, string> = {
  open: "#8a8a82",
  assigned: "#b8b8af",
  in_progress: "#41c8cc",
  review: "#7edfe2",
  done: "#1c767a",
  closed: "#5c5c55",
};

interface WorkDistributionChartProps {
  data: DashboardMetrics | undefined;
  isLoading: boolean;
}

export function WorkDistributionChart({ data, isLoading }: WorkDistributionChartProps) {
  if (isLoading) {
    return (
      <Card className="p-4">
        <SectionHeader title="Work Distribution" />
        <Skeleton className="mt-4 h-48 w-full" />
      </Card>
    );
  }

  if (!data || data.totalTasks === 0) {
    return (
      <Card className="p-4">
        <SectionHeader title="Work Distribution" />
        <EmptyState title="No task data" description="Work distribution will appear after tasks are created" />
      </Card>
    );
  }

  // For single-project view, show status breakdown as bars
  const chartData = [
    {
      name: "Tasks",
      ...data.tasksByStatus,
    },
  ];

  const statuses = Object.keys(data.tasksByStatus);

  return (
    <Card className="p-4">
      <SectionHeader title="Work Distribution" />
      <div className="mt-4 h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" barCategoryGap="20%">
            <XAxis type="number" tick={{ fill: "#8a8a82", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" tick={{ fill: "#d4d0c8", fontSize: 11 }} axisLine={false} tickLine={false} width={50} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#2a2a25",
                border: "1px solid rgba(90, 90, 82, 0.4)",
                borderRadius: 8,
                fontSize: 12,
                color: "#d4d0c8",
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
              formatter={(value: string) => <span style={{ color: "#b8b8af", textTransform: "capitalize" }}>{value.replace("_", " ")}</span>}
            />
            {statuses.map((status) => (
              <Bar
                key={status}
                dataKey={status}
                stackId="stack"
                fill={STATUS_COLORS[status] ?? "#5c5c55"}
                radius={statuses.indexOf(status) === statuses.length - 1 ? [0, 4, 4, 0] : 0}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
