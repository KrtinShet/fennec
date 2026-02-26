import { api } from "../../lib/api.js";
import { usePolling } from "../../hooks/use-polling.js";
import { useProject } from "../../hooks/useProject.js";
import { formatUsd, formatTokens } from "../../lib/format.js";
import type { CostSummary, CostBreakdownItem } from "../../lib/types.js";
import {
  Card,
  Metric,
  SectionHeader,
  EmptyState,
  Skeleton,
} from "../../components/ui/index.js";

export function CostView() {
  const { projectId } = useProject();
  const { data: summary, loading: summaryLoading, error: summaryError } = usePolling(
    () => api.costs.summary(projectId ?? undefined),
    15_000,
  );
  const { data: breakdown, loading: breakdownLoading, error: breakdownError } = usePolling(
    () => api.costs.breakdown(projectId ?? undefined),
    15_000,
  );

  const summaryData = summary as CostSummary | null;
  const breakdownData = (breakdown as CostBreakdownItem[] | null) ?? [];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Summary cards */}
      <div className="border-b border-charcoal-50/20 p-6">
        <SectionHeader title="Cost Overview" />
        {summaryError ? (
          <div className="mt-3 rounded-lg border border-fennec-red-900/50 bg-fennec-red-900/10 px-3 py-2 text-sm text-fennec-red-400">
            Failed to load cost summary: {summaryError}
          </div>
        ) : summaryLoading ? (
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-20 rounded-lg" />
            ))}
          </div>
        ) : summaryData ? (
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="px-5 py-4">
              <Metric label="Total Spend" value={formatUsd(summaryData.totalCost)} accent="red" />
            </Card>
            <Card className="px-5 py-4">
              <Metric label="Input Tokens" value={formatTokens(summaryData.totalInputTokens)} />
            </Card>
            <Card className="px-5 py-4">
              <Metric label="Output Tokens" value={formatTokens(summaryData.totalOutputTokens)} />
            </Card>
            <Card className="px-5 py-4">
              <Metric label="Events" value={String(summaryData.eventCount)} />
            </Card>
          </div>
        ) : null}
      </div>

      {/* Per-project breakdown from summary */}
      {summaryData?.byProject && summaryData.byProject.length > 0 && (
        <div className="border-b border-charcoal-50/20 p-6">
          <SectionHeader title="By Project" count={summaryData.byProject.length} />
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {summaryData.byProject.map((p) => (
              <Card
                key={p.projectId}
                className="flex items-center justify-between px-4 py-2.5"
              >
                <span className="truncate text-sm text-cream-300">{p.projectName ?? p.projectId}</span>
                <span className="ml-2 shrink-0 font-mono text-sm font-medium text-fennec-red-400">
                  {formatUsd(p.totalCost)}
                </span>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Per-task breakdown */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="border-b border-charcoal-50/20 px-6 py-3">
          <SectionHeader title="Per-Task Costs" count={breakdownData.length} />
        </div>

        {breakdownError ? (
          <div className="p-6">
            <div className="rounded-lg border border-fennec-red-900/50 bg-fennec-red-900/10 px-3 py-2 text-sm text-fennec-red-400">
              Failed to load breakdown: {breakdownError}
            </div>
          </div>
        ) : breakdownLoading ? (
          <div className="space-y-2 p-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : breakdownData.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState
              title="No cost data recorded yet"
              description="Costs will appear here as agents execute tasks"
            />
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-charcoal-50/20 text-left">
                  <th className="px-6 py-2.5 text-[10px] font-medium uppercase tracking-wider text-cream-500/50">Task</th>
                  <th className="px-4 py-2.5 text-[10px] font-medium uppercase tracking-wider text-cream-500/50">Project</th>
                  <th className="px-4 py-2.5 text-right text-[10px] font-medium uppercase tracking-wider text-cream-500/50">Input</th>
                  <th className="px-4 py-2.5 text-right text-[10px] font-medium uppercase tracking-wider text-cream-500/50">Output</th>
                  <th className="px-6 py-2.5 text-right text-[10px] font-medium uppercase tracking-wider text-cream-500/50">Cost</th>
                </tr>
              </thead>
              <tbody>
                {breakdownData.map((item) => (
                  <tr
                    key={item.taskId}
                    className="border-b border-charcoal-50/10 transition-colors hover:bg-charcoal-50/5"
                  >
                    <td className="px-6 py-2.5 text-cream-200">
                      {item.taskTitle ?? item.taskId}
                    </td>
                    <td className="px-4 py-2.5 text-cream-500">
                      {item.projectName ?? item.projectId ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-cream-400">
                      {formatTokens(item.inputTokens)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-cream-400">
                      {formatTokens(item.outputTokens)}
                    </td>
                    <td className="px-6 py-2.5 text-right font-mono font-medium text-fennec-red-400">
                      {formatUsd(item.cost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
