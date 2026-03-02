"use client";

import { use, useCallback, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useIdeas, useProposals } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Badge, Button, Card, EmptyState, Pill, SectionHeader } from "@/components/ui";
import { WorkflowBreadcrumb } from "@/components/workflow-breadcrumb";
import { usePermissions } from "@/hooks/use-auth";
import type { IdeaStatus } from "@/lib/types";

const STATUS_FILTERS: { id: IdeaStatus | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "elaborating", label: "Elaborating" },
  { id: "proposal_created", label: "Proposal Created" },
  { id: "completed", label: "Completed" },
  { id: "closed", label: "Closed" },
];

const STATUS_BADGE: Record<IdeaStatus, { variant: "teal" | "red" | "muted" | "default" | "outline"; label: string }> = {
  open: { variant: "teal", label: "Open" },
  elaborating: { variant: "default", label: "Elaborating" },
  proposal_created: { variant: "outline", label: "Proposal Created" },
  completed: { variant: "muted", label: "Completed" },
  closed: { variant: "muted", label: "Closed" },
};

export default function IdeasPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [filter, setFilter] = useState<IdeaStatus | "all">("all");
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [creating, setCreating] = useState(false);
  const queryClient = useQueryClient();
  const { openPanel } = usePanelState();
  const toast = useToast();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { allowed: canCreate, reason: createReason } = usePermissions("developer");

  const handleDelete = useCallback(async (ideaId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this idea? This cannot be undone.")) return;
    setDeletingId(ideaId);
    try {
      await api.ideas.delete(ideaId);
      void queryClient.invalidateQueries({ queryKey: ["ideas"] });
      toast.success("Idea deleted");
    } catch {
      toast.error("Failed to delete idea");
    } finally {
      setDeletingId(null);
    }
  }, [queryClient, toast]);

  const { data: ideas, isLoading } = useIdeas({
    projectId: id,
    status: filter === "all" ? undefined : filter,
  });
  const { data: proposals } = useProposals({ projectId: id });

  // Build ideaId → proposalId lookup
  const ideaProposalMap = new Map<string, string>();
  if (proposals) {
    for (const p of proposals) {
      if (p.ideaId) {
        ideaProposalMap.set(p.ideaId, p.id);
      }
    }
  }

  const ideaList = ideas ?? [];

  async function handleCreate() {
    if (!title.trim()) return;
    setCreating(true);
    try {
      const idea = await api.ideas.create({ projectId: id, title: title.trim(), content: content.trim() || undefined });
      setTitle("");
      setContent("");
      setShowForm(false);
      void queryClient.invalidateQueries({ queryKey: ["ideas"] });
      toast.success("Idea created — opening wizard");
      // Open wizard immediately so user can kick off AI elaboration
      openPanel("idea-wizard", { ideaId: idea.id, title: idea.title, projectId: id });
    } catch {
      toast.error("Failed to create idea");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-5 pt-4 pb-2 border-b border-border-subtle">
        <WorkflowBreadcrumb currentStage="idea" projectId={id} />
      </div>
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader
          title="Ideas"
          count={ideaList.length}
          action={
            canCreate ? (
              <Button size="sm" variant="secondary" onClick={() => setShowForm(!showForm)}>
                {showForm ? "Cancel" : "New Idea"}
              </Button>
            ) : (
              <span title={createReason} className="rounded-lg bg-bg-surface px-3 py-1.5 text-xs text-text-muted cursor-not-allowed">
                New Idea
              </span>
            )
          }
        />

        {/* Create form */}
        {showForm && (
          <Card className="p-4 space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Idea title..."
              className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none"
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Describe your idea (optional)..."
              rows={3}
              className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none resize-none"
            />
            <div className="flex justify-end">
              <Button size="sm" onClick={() => void handleCreate()} disabled={creating || !title.trim()}>
                {creating ? "Creating..." : "Create Idea"}
              </Button>
            </div>
          </Card>
        )}

        {/* Filters */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_FILTERS.map((f) => (
            <Pill key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </Pill>
          ))}
        </div>

        {/* List */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-16 animate-shimmer">{" "}</Card>
            ))}
          </div>
        ) : ideaList.length === 0 ? (
          <EmptyState
            title="No ideas yet"
            description={filter === "all" ? "Create your first idea to start the SDLC workflow" : `No ideas with status "${filter}"`}
            action={
              filter !== "all" ? (
                <Button size="sm" variant="ghost" onClick={() => setFilter("all")}>
                  Clear filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-1.5">
            {ideaList.map((idea) => {
              const badge = STATUS_BADGE[idea.status];
              return (
                <Card
                  key={idea.id}
                  hover
                  className="px-4 py-3"
                  onClick={() =>
                    openPanel("idea-wizard", {
                      ideaId: idea.id,
                      title: idea.title,
                      status: idea.status,
                      projectId: id,
                    })
                  }
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {idea.title}
                      </p>
                      {idea.content && (
                        <p className="mt-0.5 text-xs text-text-muted line-clamp-1">
                          {idea.content}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      {idea.status === "proposal_created" && ideaProposalMap.has(idea.id) && (
                        <Link
                          href={`/projects/${id}/proposals/${ideaProposalMap.get(idea.id)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[10px] text-teal-400 hover:text-teal-300 transition-colors"
                        >
                          View Proposal
                        </Link>
                      )}
                      <span className="font-mono text-[10px] text-text-muted/40 tabular-nums">
                        {relativeTime(idea.createdAt)}
                      </span>
                      <button
                        onClick={(e) => void handleDelete(idea.id, e)}
                        disabled={deletingId === idea.id}
                        className="rounded p-1 text-text-muted/30 hover:text-fennec-red-400 hover:bg-fennec-red-500/10 transition-colors"
                        title="Delete idea"
                        aria-label="Delete idea"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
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
