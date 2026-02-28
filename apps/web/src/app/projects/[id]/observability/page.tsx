"use client";

import { use } from "react";
import { SectionHeader } from "@/components/ui";
import { usePanelState } from "@/hooks/use-panel";
import {
  useObservabilityDashboard,
  useAgentWorkload,
  useCycleTimeStats,
  useVelocityTrend,
  useCostTimeseries,
} from "@/hooks/use-observability";
import { KpiStrip } from "@/components/views/observability/kpi-strip";
import { ActiveDelegations } from "@/components/views/observability/active-delegations";
import { AgentUtilization } from "@/components/views/observability/agent-utilization";
import { CompletionProgress } from "@/components/views/observability/completion-progress";
import { WorkDistributionChart } from "@/components/views/observability/work-distribution-chart";
import { VelocityTrendChart } from "@/components/views/observability/velocity-trend-chart";
import { CycleTimeAnalysis } from "@/components/views/observability/cycle-time-analysis";
import { CostBurnChart } from "@/components/views/observability/cost-burn-chart";

export default function ProjectObservabilityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = use(params);
  const { openPanel } = usePanelState();
  const { data: dashboard, isLoading: dashboardLoading } = useObservabilityDashboard(projectId);
  const { data: workload, isLoading: workloadLoading } = useAgentWorkload();
  const { data: cycleTime, isLoading: cycleLoading } = useCycleTimeStats(projectId);
  const { data: velocity, isLoading: velocityLoading } = useVelocityTrend(projectId);
  const { data: costTs, isLoading: costLoading } = useCostTimeseries(projectId);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        <SectionHeader title="Observability" />

        {/* KPI Strip */}
        <KpiStrip data={dashboard} isLoading={dashboardLoading} />

        {/* Two columns: Delegations + Utilization */}
        <div className="grid gap-6 lg:grid-cols-2">
          <ActiveDelegations
            data={workload}
            isLoading={workloadLoading}
            onTaskClick={(taskId) => openPanel("task-timeline", { taskId })}
          />
          <AgentUtilization
            workload={workload}
            dashboard={dashboard}
            isLoading={workloadLoading || dashboardLoading}
          />
        </div>

        {/* Two columns: Completion + Work Distribution */}
        <div className="grid gap-6 lg:grid-cols-2">
          <CompletionProgress data={dashboard} isLoading={dashboardLoading} />
          <WorkDistributionChart data={dashboard} isLoading={dashboardLoading} />
        </div>

        {/* Full width: Velocity */}
        <VelocityTrendChart data={velocity} isLoading={velocityLoading} />

        {/* Full width: Cycle Time */}
        <CycleTimeAnalysis data={cycleTime} isLoading={cycleLoading} />

        {/* Full width: Cost Burn */}
        <CostBurnChart data={costTs} isLoading={costLoading} />
      </div>
    </div>
  );
}
