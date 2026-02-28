"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { CostTimeseriesPoint } from "@/lib/types";
import { formatUsd } from "@/lib/format";
import { Card, SectionHeader, Skeleton, EmptyState } from "@/components/ui";

interface CostBurnChartProps {
  data: CostTimeseriesPoint[] | undefined;
  isLoading: boolean;
}

export function CostBurnChart({ data, isLoading }: CostBurnChartProps) {
  if (isLoading) {
    return (
      <Card className="p-4">
        <SectionHeader title="Cost Burn" />
        <Skeleton className="mt-4 h-48 w-full" />
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card className="p-4">
        <SectionHeader title="Cost Burn" />
        <EmptyState title="No cost data" description="Cost burn will appear after agents are used" />
      </Card>
    );
  }

  // Build cumulative data
  let cumulative = 0;
  const chartData = data.map((point) => {
    cumulative += Number(point.cost) || 0;
    return {
      timestamp: point.timestamp,
      cost: cumulative,
    };
  });

  return (
    <Card className="p-4">
      <SectionHeader title="Cost Burn" />
      <div className="mt-4 h-48">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#41c8cc" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#41c8cc" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="timestamp"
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
              tickFormatter={(v: number) => formatUsd(v)}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#2a2a25",
                border: "1px solid rgba(90, 90, 82, 0.4)",
                borderRadius: 8,
                fontSize: 12,
                color: "#d4d0c8",
              }}
              formatter={(value) => [formatUsd(Number(value)), "Total Cost"]}
              labelFormatter={(label) => new Date(String(label)).toLocaleDateString()}
            />
            <Area
              type="monotone"
              dataKey="cost"
              stroke="#41c8cc"
              strokeWidth={2}
              fill="url(#costGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
