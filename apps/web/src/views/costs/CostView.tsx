import { api } from "../../lib/api.js";
import { usePolling } from "../../hooks/use-polling.js";
import type { CostSummary, CostBreakdownItem } from "../../lib/types.js";

function formatUsd(amount: number | string): string {
  const n = Number(amount) || 0;
  return `$${n.toFixed(2)}`;
}

function formatTokens(count: number | string): string {
  const n = Number(count) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function CostView() {
  const { data: summary, loading: summaryLoading, error: summaryError } = usePolling(
    () => api.costs.summary(),
    15_000,
  );
  const { data: breakdown, loading: breakdownLoading, error: breakdownError } = usePolling(
    () => api.costs.breakdown(),
    15_000,
  );

  const summaryData = summary as CostSummary | null;
  const breakdownData = (breakdown as CostBreakdownItem[] | null) ?? [];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Summary cards */}
      <div className="border-b border-zinc-800 p-4">
        {summaryError ? (
          <div className="rounded border border-red-800 bg-red-950 px-3 py-2 text-sm text-red-300">
            Failed to load cost summary: {summaryError}
          </div>
        ) : summaryLoading ? (
          <div className="flex gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 flex-1 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900/50" />
            ))}
          </div>
        ) : summaryData ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <SummaryCard
              label="Total Spend"
              value={formatUsd(summaryData.totalCost)}
              accent
            />
            <SummaryCard
              label="Input Tokens"
              value={formatTokens(summaryData.totalInputTokens)}
            />
            <SummaryCard
              label="Output Tokens"
              value={formatTokens(summaryData.totalOutputTokens)}
            />
            <SummaryCard
              label="Events"
              value={String(summaryData.eventCount)}
            />
          </div>
        ) : null}
      </div>

      {/* Per-project breakdown from summary */}
      {summaryData?.byProject && summaryData.byProject.length > 0 && (
        <div className="border-b border-zinc-800 p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
            By Project
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {summaryData.byProject.map((p) => (
              <div
                key={p.projectId}
                className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2"
              >
                <span className="truncate text-sm text-zinc-300">{p.projectName ?? p.projectId}</span>
                <span className="ml-2 shrink-0 text-sm font-medium text-amber-400">
                  {formatUsd(p.totalCost)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-task breakdown */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="border-b border-zinc-800 px-4 py-2">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Per-Task Costs
          </h2>
        </div>

        {breakdownError ? (
          <div className="p-4">
            <div className="rounded border border-red-800 bg-red-950 px-3 py-2 text-sm text-red-300">
              Failed to load breakdown: {breakdownError}
            </div>
          </div>
        ) : breakdownLoading ? (
          <div className="space-y-2 p-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded border border-zinc-800 bg-zinc-900/50" />
            ))}
          </div>
        ) : breakdownData.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2">
            <p className="text-sm text-zinc-500">No cost data recorded yet</p>
            <p className="text-xs text-zinc-600">
              Costs will appear here as agents execute tasks
            </p>
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-left text-xs text-zinc-500">
                  <th className="px-4 py-2 font-medium">Task</th>
                  <th className="px-4 py-2 font-medium">Project</th>
                  <th className="px-4 py-2 text-right font-medium">Input</th>
                  <th className="px-4 py-2 text-right font-medium">Output</th>
                  <th className="px-4 py-2 text-right font-medium">Cost</th>
                </tr>
              </thead>
              <tbody>
                {breakdownData.map((item) => (
                  <tr
                    key={item.taskId}
                    className="border-b border-zinc-800/50 transition-colors hover:bg-zinc-900/50"
                  >
                    <td className="px-4 py-2 text-zinc-300">
                      {item.taskTitle ?? item.taskId}
                    </td>
                    <td className="px-4 py-2 text-zinc-500">
                      {item.projectName ?? item.projectId ?? "-"}
                    </td>
                    <td className="px-4 py-2 text-right text-zinc-400">
                      {formatTokens(item.inputTokens)}
                    </td>
                    <td className="px-4 py-2 text-right text-zinc-400">
                      {formatTokens(item.outputTokens)}
                    </td>
                    <td className="px-4 py-2 text-right font-medium text-amber-400">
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

function SummaryCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
      <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
        {label}
      </p>
      <p className={`mt-1 text-xl font-semibold ${accent ? "text-amber-400" : "text-zinc-200"}`}>
        {value}
      </p>
    </div>
  );
}
