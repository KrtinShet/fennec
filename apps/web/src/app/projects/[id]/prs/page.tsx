"use client";

import { use, useState } from "react";
import Link from "next/link";
import { usePRs, usePR, usePRDiff, usePRChecks } from "@/hooks/use-prs";
import { SectionHeader } from "@/components/ui/section-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { PRCard } from "@/components/views/prs/pr-card";
import { PRDiffViewer } from "@/components/views/prs/pr-diff-viewer";

export default function PRsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = use(params);
  const { data: prs, isLoading } = usePRs(projectId);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(false);

  const { data: detail } = usePR(selectedGroupId ?? "");
  const { data: diffData, isLoading: diffLoading } = usePRDiff(
    selectedGroupId ?? "",
    showDiff && !!selectedGroupId,
  );
  const { data: checksData } = usePRChecks(selectedGroupId ?? "");

  if (isLoading) {
    return (
      <div className="p-5">
        <div className="h-6 w-32 animate-pulse rounded bg-charcoal-50/20" />
        <div className="mt-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-charcoal-200" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* PR list */}
      <div className={`flex flex-col overflow-y-auto border-r border-charcoal-50/20 p-5 ${
        selectedGroupId ? "w-80 flex-shrink-0" : "flex-1"
      }`}>
        <SectionHeader title="Pull Requests" count={prs?.length ?? 0} />

        {(!prs || prs.length === 0) ? (
          <EmptyState
            title="No pull requests"
            description="PRs will appear here when task groups create them."
          />
        ) : (
          <div className="mt-4 space-y-2">
            {prs.map((pr) => (
              <PRCard
                key={pr.groupId}
                pr={pr}
                isSelected={selectedGroupId === pr.groupId}
                onClick={() => {
                  setSelectedGroupId(
                    selectedGroupId === pr.groupId ? null : pr.groupId,
                  );
                  setShowDiff(false);
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Detail panel */}
      {selectedGroupId && detail && (
        <div className="flex flex-1 flex-col overflow-y-auto p-5">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-semibold text-cream-100">
                {detail.groupTitle}
              </h2>
              <a
                href={detail.prUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 text-xs text-teal-400 hover:text-teal-300 hover:underline"
              >
                {detail.prUrl}
              </a>
            </div>
            <button
              className="text-xs text-cream-500 hover:text-cream-300"
              onClick={() => setSelectedGroupId(null)}
            >
              Close
            </button>
          </div>

          {/* Tasks */}
          <div className="mt-5">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-cream-500">
              Tasks
            </h3>
            <div className="space-y-1.5">
              {detail.tasks.map((task) => (
                <Link
                  key={task.id}
                  href={`/projects/${projectId}/board?taskId=${task.id}`}
                  className="flex items-center justify-between rounded-lg bg-charcoal-200 px-3 py-2 hover:bg-charcoal-50/30 transition-colors group"
                >
                  <span className="text-sm text-cream-200 group-hover:text-cream-100">{task.title}</span>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        task.status === "done" ? "teal" :
                        task.status === "closed" ? "red" :
                        "muted"
                      }
                    >
                      {task.status}
                    </Badge>
                    <Badge variant="outline">{task.priority}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* CI Checks */}
          {checksData && checksData.checks.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-cream-500">
                CI Checks
              </h3>
              <div className="space-y-1">
                {checksData.checks.map((check, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-lg bg-charcoal-200 px-3 py-2"
                  >
                    <span className="text-sm text-cream-200">{check.name}</span>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          check.status === "pass" ? "teal" :
                          check.status === "fail" ? "red" :
                          "muted"
                        }
                        dot
                      >
                        {check.status}
                      </Badge>
                      <span className="text-[11px] text-cream-500 tabular-nums">
                        {check.detail}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Diff toggle */}
          <div className="mt-5">
            <button
              onClick={() => setShowDiff(!showDiff)}
              className="rounded-md bg-charcoal-50/40 px-3 py-1.5 text-xs font-medium text-cream-300 hover:bg-charcoal-50/60 transition-colors"
            >
              {showDiff ? "Hide Diff" : "Show Diff"}
            </button>

            {showDiff && (
              <div className="mt-3 max-h-[600px] overflow-y-auto rounded-lg border border-charcoal-50/20">
                {diffLoading ? (
                  <div className="py-8 text-center text-sm text-cream-500">
                    Loading diff...
                  </div>
                ) : diffData?.diff ? (
                  <PRDiffViewer diff={diffData.diff} />
                ) : (
                  <div className="py-8 text-center text-sm text-cream-500">
                    Could not load diff. Make sure gh CLI is authenticated.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
