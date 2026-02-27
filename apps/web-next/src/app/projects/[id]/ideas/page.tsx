"use client";

import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useIdeas } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Badge, Button, Card, EmptyState, Pill, SectionHeader } from "@/components/ui";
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

  const { data: ideas, isLoading } = useIdeas({
    projectId: id,
    status: filter === "all" ? undefined : filter,
  });

  const ideaList = ideas ?? [];

  async function handleCreate() {
    if (!title.trim()) return;
    setCreating(true);
    try {
      await api.ideas.create({ projectId: id, title: title.trim(), content: content.trim() || undefined });
      setTitle("");
      setContent("");
      setShowForm(false);
      void queryClient.invalidateQueries({ queryKey: ["ideas"] });
    } catch {
      // error handled silently
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader
          title="Ideas"
          count={ideaList.length}
          action={
            <Button size="sm" variant="secondary" onClick={() => setShowForm(!showForm)}>
              {showForm ? "Cancel" : "New Idea"}
            </Button>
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
              className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-2 text-sm text-cream-100 placeholder:text-cream-500/50 focus:border-teal-500/50 focus:outline-none"
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Describe your idea (optional)..."
              rows={3}
              className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-2 text-sm text-cream-100 placeholder:text-cream-500/50 focus:border-teal-500/50 focus:outline-none resize-none"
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
                      <p className="text-sm font-medium text-cream-200 truncate">
                        {idea.title}
                      </p>
                      {idea.content && (
                        <p className="mt-0.5 text-xs text-cream-500 line-clamp-1">
                          {idea.content}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      <span className="font-mono text-[10px] text-cream-500/40 tabular-nums">
                        {relativeTime(idea.createdAt)}
                      </span>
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
