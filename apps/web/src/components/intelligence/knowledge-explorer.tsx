"use client";

import { useState } from "react";
import { useKnowledgeSearch } from "@/hooks/use-queries";
import { relativeTime } from "@/lib/format";
import { Badge, Card, EmptyState } from "@/components/ui";

interface KnowledgeExplorerProps {
  projectId: string;
}

type KnowledgeCategory = "all" | "gotcha" | "convention" | "pattern" | "architecture";

const CATEGORY_LABELS: Record<KnowledgeCategory, string> = {
  all: "All",
  gotcha: "Gotchas",
  convention: "Conventions",
  pattern: "Patterns",
  architecture: "Architecture",
};

const CATEGORY_COLORS: Record<string, "default" | "red" | "teal" | "muted" | "outline"> = {
  gotcha: "red",
  convention: "teal",
  pattern: "default",
  architecture: "outline",
};

export function KnowledgeExplorer({ projectId }: KnowledgeExplorerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<KnowledgeCategory>("all");

  // Use a broad search to fetch knowledge entries — empty query won't fire
  const queryTerm = searchQuery.trim() || "project context";
  const { data: results, isLoading, isError } = useKnowledgeSearch(queryTerm, projectId, 50);

  const entries = results ?? [];

  // Filter by category
  const filtered = activeCategory === "all"
    ? entries
    : entries.filter((entry) => {
        const entryType = (entry.type ?? "").toLowerCase();
        const metaCategory = String(entry.metadata?.["category"] ?? "").toLowerCase();
        return entryType === activeCategory || metaCategory === activeCategory;
      });

  // Group entries by type for the overview
  const categoryCounts: Record<string, number> = {};
  for (const entry of entries) {
    const cat = String(entry.metadata?.["category"] ?? entry.type ?? "other").toLowerCase();
    categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1;
  }

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-border-default bg-bg-surface px-3 py-2">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0 text-text-muted/40"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search agent memories..."
            className="w-full bg-transparent text-sm text-text-primary placeholder-text-muted/40 outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="text-text-muted/40 hover:text-text-secondary transition-colors"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Category filter */}
      <div className="flex items-center gap-1.5">
        {(Object.keys(CATEGORY_LABELS) as KnowledgeCategory[]).map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
              activeCategory === cat
                ? "bg-teal-500/20 text-teal-300"
                : "bg-bg-elevated text-text-muted hover:text-text-secondary"
            }`}
          >
            {CATEGORY_LABELS[cat]}
            {cat !== "all" && categoryCounts[cat] !== undefined && (
              <span className="ml-1 opacity-60">{categoryCounts[cat]}</span>
            )}
          </button>
        ))}
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="h-16 animate-shimmer">{" "}</Card>
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          title="Knowledge unavailable"
          description="The knowledge service may not be running or the project has no indexed memories yet."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No memories found"
          description={
            searchQuery
              ? "Try a different search term or broaden your query."
              : "Agent memories will be indexed here as tasks are executed and decisions are made."
          }
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((entry) => {
            const category = String(
              entry.metadata?.["category"] ?? entry.type ?? "other"
            ).toLowerCase();
            const confidence = entry.metadata?.["confidence"] as number | undefined;
            const hitCount = entry.metadata?.["hitCount"] as number | undefined;
            const badgeVariant = CATEGORY_COLORS[category] ?? "muted";

            return (
              <Card key={entry.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant={badgeVariant} size="sm">
                        {category}
                      </Badge>
                      {confidence !== undefined && (
                        <span className="text-[10px] font-mono text-text-muted/50">
                          {Math.round(confidence * 100)}% conf
                        </span>
                      )}
                      {hitCount !== undefined && hitCount > 0 && (
                        <span className="text-[10px] font-mono text-text-muted/50">
                          {hitCount} hit{hitCount !== 1 ? "s" : ""}
                        </span>
                      )}
                      {entry.score !== undefined && (
                        <span className="text-[10px] font-mono text-teal-400/60">
                          {entry.score.toFixed(2)} relevance
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed line-clamp-3">
                      {entry.content}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums whitespace-nowrap">
                    {relativeTime(entry.createdAt)}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
