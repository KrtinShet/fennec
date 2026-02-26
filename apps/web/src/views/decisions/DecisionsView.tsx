import { useState, useCallback } from "react";
import { api } from "../../lib/api.js";
import type { Decision } from "../../lib/types.js";
import { relativeTime } from "../../lib/format.js";
import { usePolling } from "../../hooks/use-polling.js";
import { useProject } from "../../hooks/useProject.js";
import {
  Button,
  Card,
  SlidePanel,
  SectionHeader,
  EmptyState,
} from "../../components/ui/index.js";

/* ─── DecisionsView ───────────────────────────────────── */

export function DecisionsView() {
  const { projectId } = useProject();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(false);

  const { data, refetch } = usePolling(
    () => api.decisions.list(projectId ?? undefined),
    10_000,
  );
  const decisions = (data as Decision[] | null) ?? [];

  const toggleExpand = useCallback((id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  }, []);

  const handleCreated = useCallback(() => {
    setShowPanel(false);
    void refetch();
  }, [refetch]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-charcoal-50/20 px-6 py-4">
        <SectionHeader
          title="Decisions"
          count={decisions.length}
          action={
            <Button variant="secondary" size="sm" onClick={() => setShowPanel(true)}>
              Log Decision
            </Button>
          }
        />
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {decisions.length === 0 ? (
          <EmptyState
            title="No decisions logged"
            description="Record architectural and design decisions for future reference"
            action={
              <Button variant="secondary" size="sm" onClick={() => setShowPanel(true)}>
                Log Decision
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {decisions.map((d) => (
              <DecisionCard
                key={d.id}
                decision={d}
                expanded={expandedId === d.id}
                onToggle={() => toggleExpand(d.id)}
              />
            ))}
          </div>
        )}
      </div>

      <SlidePanel
        open={showPanel}
        onClose={() => setShowPanel(false)}
        title="Log Decision"
      >
        <CreateDecisionForm
          projectId={projectId}
          onCreated={handleCreated}
        />
      </SlidePanel>
    </div>
  );
}

/* ─── Decision Card ───────────────────────────────────── */

function DecisionCard({
  decision,
  expanded,
  onToggle,
}: {
  decision: Decision;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <Card
      className={`p-4 cursor-pointer transition-colors ${
        expanded ? "bg-charcoal-100" : ""
      }`}
      onClick={onToggle}
    >
      <p className="text-sm font-medium text-cream-100">{decision.title}</p>

      {!expanded && decision.rationale && (
        <p className="mt-1.5 text-xs text-cream-300/70 line-clamp-2">
          {decision.rationale}
        </p>
      )}

      {!expanded && decision.context && (
        <p className="mt-1 text-xs text-cream-500/50 truncate">
          {decision.context}
        </p>
      )}

      {expanded && (
        <div className="mt-3 space-y-3 animate-fade-in">
          {decision.rationale && (
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-cream-500">
                Rationale
              </span>
              <p className="mt-1 text-xs text-cream-300/80 leading-relaxed whitespace-pre-wrap">
                {decision.rationale}
              </p>
            </div>
          )}
          {decision.context && (
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-cream-500">
                Context
              </span>
              <p className="mt-1 text-xs text-cream-500/70 leading-relaxed whitespace-pre-wrap">
                {decision.context}
              </p>
            </div>
          )}
        </div>
      )}

      <p className="mt-2 font-mono text-[11px] text-cream-500/40">
        {relativeTime(decision.createdAt)}
      </p>
    </Card>
  );
}

/* ─── Create Decision Form ────────────────────────────── */

function CreateDecisionForm({
  projectId,
  onCreated,
}: {
  projectId: string | null;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [rationale, setRationale] = useState("");
  const [context, setContext] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!title.trim() || !projectId) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.decisions.create({
        projectId,
        title: title.trim(),
        rationale: rationale.trim() || undefined,
        context: context.trim() || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log decision");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-5 space-y-4">
      {!projectId && (
        <p className="text-xs text-fennec-red-400">Select a project first.</p>
      )}

      {error && <p className="text-xs text-fennec-red-400">{error}</p>}

      <div className="space-y-1">
        <label className="text-[11px] font-medium uppercase tracking-wider text-cream-500">
          Title
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Decision title"
          className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-100 placeholder:text-cream-500/40 focus:border-teal-500/50 focus:outline-none"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-medium uppercase tracking-wider text-cream-500">
          Rationale
        </label>
        <textarea
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          placeholder="Why was this decision made?"
          rows={4}
          className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-100 placeholder:text-cream-500/40 focus:border-teal-500/50 focus:outline-none resize-none"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-medium uppercase tracking-wider text-cream-500">
          Context
        </label>
        <textarea
          value={context}
          onChange={(e) => setContext(e.target.value)}
          placeholder="Alternatives considered, trade-offs..."
          rows={3}
          className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-100 placeholder:text-cream-500/40 focus:border-teal-500/50 focus:outline-none resize-none"
        />
      </div>

      <Button
        variant="primary"
        size="sm"
        disabled={!title.trim() || !projectId || submitting}
        onClick={() => void handleSubmit()}
      >
        {submitting ? "Logging..." : "Log Decision"}
      </Button>
    </div>
  );
}
