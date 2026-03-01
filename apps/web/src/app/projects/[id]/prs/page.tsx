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
        <div className="h-6 w-32 animate-pulse rounded bg-bg-sunken" />
        <div className="mt-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* PR list */}
      <div className={`flex flex-col overflow-y-auto border-r border-border-default p-5 ${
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
              <h2 className="text-base font-semibold text-text-primary">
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
              className="text-xs text-text-muted hover:text-text-secondary"
              onClick={() => setSelectedGroupId(null)}
            >
              Close
            </button>
          </div>

          {/* Tasks */}
          <div className="mt-5">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Tasks
            </h3>
            <div className="space-y-1.5">
              {detail.tasks.map((task) => (
                <Link
                  key={task.id}
                  href={`/projects/${projectId}/board?taskId=${task.id}`}
                  className="flex items-center justify-between rounded-lg bg-bg-surface px-3 py-2 hover:bg-bg-sunken transition-colors group"
                >
                  <span className="text-sm text-text-primary group-hover:text-text-primary">{task.title}</span>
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
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
                CI Checks
              </h3>
              <div className="space-y-1">
                {checksData.checks.map((check, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-lg bg-bg-surface px-3 py-2"
                  >
                    <span className="text-sm text-text-primary">{check.name}</span>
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
                      <span className="text-[11px] text-text-muted tabular-nums">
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
              className="rounded-md bg-bg-elevated px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-bg-elevated transition-colors"
            >
              {showDiff ? "Hide Diff" : "Show Diff"}
            </button>

            {showDiff && (
              <div className="mt-3 max-h-[600px] overflow-y-auto rounded-lg border border-border-default">
                {diffLoading ? (
                  <div className="py-8 text-center text-sm text-text-muted">
                    Loading diff...
                  </div>
                ) : diffData?.diff ? (
                  <PRDiffViewer diff={diffData.diff} />
                ) : (
                  <div className="py-8 text-center text-sm text-text-muted">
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
