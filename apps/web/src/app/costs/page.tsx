"use client";

import { useCostSummary, useCostBreakdown } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { formatUsd, formatTokens } from "@/lib/format";
import { Card, EmptyState, Metric, SectionHeader } from "@/components/ui";

export default function CostsPage() {
  const { data: summary, isLoading: summaryLoading } = useCostSummary();
  const { data: breakdown, isLoading: breakdownLoading } = useCostBreakdown();
  const { openPanel } = usePanelState();

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
        <SectionHeader title="Cost Dashboard" />

        {/* Summary metrics */}
        {summaryLoading ? (
          <div className="flex gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 w-40 rounded-lg bg-charcoal-50/10 animate-shimmer" />
            ))}
          </div>
        ) : summary ? (
          <div className="flex items-center gap-6 flex-wrap">
            <Metric label="Total Cost" value={formatUsd(summary.totalCost)} accent="red" />
            <Metric label="Input Tokens" value={formatTokens(summary.totalInputTokens)} />
            <Metric label="Output Tokens" value={formatTokens(summary.totalOutputTokens)} />
            <Metric label="Events" value={summary.eventCount} />
          </div>
        ) : (
          <EmptyState title="No cost data available" />
        )}

        {/* Per-project breakdown */}
        {summary?.byProject && summary.byProject.length > 0 && (
          <section>
            <SectionHeader title="By Project" count={summary.byProject.length} />
            <Card className="mt-3 overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-charcoal-50/20">
                    <th className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-cream-500">
                      Project
                    </th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-cream-500">
                      Cost
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal-50/10">
                  {summary.byProject.map((row) => (
                    <tr key={row.projectId} className="hover:bg-charcoal-50/10 transition-colors">
                      <td className="px-4 py-2.5 text-sm text-cream-200">
                        {row.projectName ?? row.projectId.slice(0, 8)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm text-fennec-red-400 tabular-nums">
                        {formatUsd(row.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </section>
        )}

        {/* Per-task breakdown */}
        <section>
          <SectionHeader title="By Task" count={breakdown?.length ?? 0} />
          {breakdownLoading ? (
            <Card className="mt-3 h-40 animate-shimmer">{" "}</Card>
          ) : !breakdown || breakdown.length === 0 ? (
            <Card className="mt-3 px-4 py-8">
              <EmptyState title="No per-task cost data" description="Costs appear after tasks are executed by agents" />
            </Card>
          ) : (
            <Card className="mt-3 overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-charcoal-50/20">
                    <th className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-cream-500">
                      Task
                    </th>
                    <th className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-cream-500">
                      Project
                    </th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-cream-500">
                      Input
                    </th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-cream-500">
                      Output
                    </th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-cream-500">
                      Cost
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal-50/10">
                  {breakdown.map((row) => (
                    <tr
                      key={row.taskId}
                      className="hover:bg-charcoal-50/10 transition-colors cursor-pointer"
                      onClick={() => openPanel("task-detail", { taskId: row.taskId })}
                    >
                      <td className="px-4 py-2.5 text-sm text-cream-200 truncate max-w-[200px]">
                        {row.taskTitle ?? row.taskId.slice(0, 8)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-cream-500">
                        {row.projectName ?? row.projectId?.slice(0, 8) ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-cream-400 tabular-nums">
                        {formatTokens(row.inputTokens)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-cream-400 tabular-nums">
                        {formatTokens(row.outputTokens)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm text-fennec-red-400 tabular-nums">
                        {formatUsd(row.cost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
