"use client";

import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useDecisions } from "@/hooks/use-queries";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Button, Card, EmptyState, SectionHeader } from "@/components/ui";

export default function DecisionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const { data: decisions, isLoading } = useDecisions(id);
  const toast = useToast();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [rationale, setRationale] = useState("");
  const [context, setContext] = useState("");
  const [creating, setCreating] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const decisionList = decisions ?? [];

  function toggleExpand(decisionId: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(decisionId)) next.delete(decisionId);
      else next.add(decisionId);
      return next;
    });
  }

  async function handleCreate() {
    if (!title.trim()) return;
    setCreating(true);
    try {
      await api.decisions.create({
        projectId: id,
        title: title.trim(),
        rationale: rationale.trim() || undefined,
        context: context.trim() || undefined,
      });
      setTitle("");
      setRationale("");
      setContext("");
      setShowForm(false);
      void queryClient.invalidateQueries({ queryKey: ["decisions"] });
      toast.success("Decision logged");
    } catch {
      toast.error("Failed to log decision");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader
          title="Decision Log"
          count={decisionList.length}
          action={
            <Button size="sm" variant="secondary" onClick={() => setShowForm(!showForm)}>
              {showForm ? "Cancel" : "Log Decision"}
            </Button>
          }
        />

        {/* Create form */}
        {showForm && (
          <Card className="p-4 space-y-3">
            <div>
              <label className="text-[11px] font-medium uppercase tracking-wider text-text-muted mb-1.5 block">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Decision title..."
                className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium uppercase tracking-wider text-text-muted mb-1.5 block">
                Rationale
              </label>
              <textarea
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
                placeholder="Why was this decision made?"
                rows={3}
                className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none resize-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium uppercase tracking-wider text-text-muted mb-1.5 block">
                Context
              </label>
              <textarea
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="Alternatives considered, trade-offs, tags..."
                rows={2}
                className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none resize-none"
              />
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => void handleCreate()} disabled={creating || !title.trim()}>
                {creating ? "Logging..." : "Log Decision"}
              </Button>
            </div>
          </Card>
        )}

        {/* List */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-20 animate-shimmer">{" "}</Card>
            ))}
          </div>
        ) : decisionList.length === 0 ? (
          <EmptyState
            title="No decisions logged"
            description="Decisions are automatically logged when proposals are approved, decompositions are created, or architectural choices are made. You can also manually log decisions using the button above."
          />
        ) : (
          <div className="space-y-1.5">
            {decisionList.map((decision) => {
              const isExpanded = expandedIds.has(decision.id);
              const hasDetails = !!decision.rationale || !!decision.context;

              return (
                <Card
                  key={decision.id}
                  className={`px-4 py-3 transition-colors ${hasDetails ? "cursor-pointer hover:bg-bg-surface/50" : ""}`}
                  onClick={() => { if (hasDetails) toggleExpand(decision.id); }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {hasDetails && (
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className={`shrink-0 text-text-muted/40 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                          >
                            <polyline points="9 18 15 12 9 6" />
                          </svg>
                        )}
                        <p className="text-sm font-medium text-text-primary">{decision.title}</p>
                      </div>
                      {!isExpanded && decision.rationale && (
                        <p className="mt-1 text-xs text-text-muted line-clamp-1 pl-5">
                          {decision.rationale}
                        </p>
                      )}
                      {isExpanded && (
                        <div className="mt-2 pl-5 space-y-2">
                          {decision.rationale && (
                            <div>
                              <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/50">
                                Rationale
                              </span>
                              <p className="mt-0.5 text-xs text-text-secondary leading-relaxed whitespace-pre-wrap">
                                {decision.rationale}
                              </p>
                            </div>
                          )}
                          {decision.context && (
                            <div>
                              <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/50">
                                Context
                              </span>
                              <p className="mt-0.5 text-xs text-text-secondary leading-relaxed whitespace-pre-wrap">
                                {decision.context}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums">
                      {relativeTime(decision.createdAt)}
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
