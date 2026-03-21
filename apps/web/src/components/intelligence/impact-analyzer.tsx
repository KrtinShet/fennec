"use client";

import { useState, useCallback } from "react";
import { useKnowledgeSearch } from "@/hooks/use-queries";
import { Badge, Button, Card, EmptyState } from "@/components/ui";

interface ImpactAnalyzerProps {
  projectId: string;
}

export function ImpactAnalyzer({ projectId }: ImpactAnalyzerProps) {
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");

  const { data: results, isLoading, isError } = useKnowledgeSearch(
    activeQuery,
    projectId,
    20,
  );

  const handleSubmit = useCallback(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setActiveQuery(trimmed);
  }, [query]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit],
  );

  const entries = results ?? [];

  // Categorize results
  const importers = entries.filter((e) => {
    const content = e.content.toLowerCase();
    return content.includes("import") || content.includes("require") || content.includes("depends");
  });

  const testFiles = entries.filter((e) => {
    const content = e.content.toLowerCase();
    const meta = e.metadata ?? {};
    const filePath = String(meta["filePath"] ?? meta["file"] ?? "");
    return (
      content.includes("test") ||
      content.includes("spec") ||
      filePath.includes(".test.") ||
      filePath.includes(".spec.") ||
      filePath.includes("__tests__")
    );
  });

  const otherResults = entries.filter(
    (e) => !importers.includes(e) && !testFiles.includes(e),
  );

  return (
    <div className="space-y-5">
      {/* Input */}
      <Card className="px-4 py-4">
        <label className="text-[11px] font-medium uppercase tracking-wider text-text-muted mb-2 block">
          Analyze Impact
        </label>
        <p className="text-xs text-text-muted/60 mb-3">
          Enter a file path, module name, or function name to find what depends on it,
          which tests cover it, and related knowledge entries.
        </p>
        <div className="flex items-center gap-2">
          <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-border-default bg-bg-page px-3 py-2">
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
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="e.g. packages/core/src/event-bus.ts or TaskExecutor"
              className="w-full bg-transparent text-sm text-text-primary placeholder-text-muted/30 outline-none font-mono"
            />
          </div>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!query.trim() || isLoading}
          >
            {isLoading ? "Analyzing..." : "Analyze"}
          </Button>
        </div>
      </Card>

      {/* Results */}
      {activeQuery && (
        <>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="h-16 animate-shimmer">{" "}</Card>
              ))}
            </div>
          ) : isError ? (
            <EmptyState
              title="Analysis unavailable"
              description="The knowledge service may not be running. Impact analysis requires indexed project knowledge."
            />
          ) : entries.length === 0 ? (
            <EmptyState
              title="No results found"
              description={`No knowledge entries match "${activeQuery}". Try a different file path or module name, or ensure the project has been scanned and knowledge has been indexed.`}
            />
          ) : (
            <div className="space-y-5">
              {/* Importers / Dependencies */}
              {importers.length > 0 && (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-2">
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-teal-400"
                    >
                      <path d="M16 3h5v5" />
                      <path d="M8 3H3v5" />
                      <path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3" />
                      <path d="m15 9 6-6" />
                    </svg>
                    Files That Reference This
                    <span className="text-text-muted/40">{importers.length}</span>
                  </h3>
                  <div className="space-y-1.5">
                    {importers.map((entry) => (
                      <ResultCard key={entry.id} entry={entry} />
                    ))}
                  </div>
                </section>
              )}

              {/* Test Coverage */}
              {testFiles.length > 0 && (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-2">
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-green-400"
                    >
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    Test Coverage
                    <span className="text-text-muted/40">{testFiles.length}</span>
                  </h3>
                  <div className="space-y-1.5">
                    {testFiles.map((entry) => (
                      <ResultCard key={entry.id} entry={entry} />
                    ))}
                  </div>
                </section>
              )}

              {/* Other Related */}
              {otherResults.length > 0 && (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-2">
                    Related Knowledge
                    <span className="text-text-muted/40">{otherResults.length}</span>
                  </h3>
                  <div className="space-y-1.5">
                    {otherResults.map((entry) => (
                      <ResultCard key={entry.id} entry={entry} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}

      {/* Empty initial state */}
      {!activeQuery && (
        <div className="text-center py-12">
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mx-auto text-text-muted/20 mb-4"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
          </svg>
          <p className="text-xs text-text-muted/60">
            Enter a file, module, or symbol name above to see its impact across the codebase.
          </p>
        </div>
      )}
    </div>
  );
}

/* ─── Shared result card ─────────────────────────────── */

function ResultCard({ entry }: { entry: { id: string; type: string; content: string; metadata: Record<string, unknown>; score?: number } }) {
  const meta = entry.metadata ?? {};
  const filePath = String(meta["filePath"] ?? meta["file"] ?? "");

  return (
    <Card className="px-4 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-0.5">
            <Badge variant="muted" size="sm">{entry.type}</Badge>
            {filePath && (
              <span className="text-[10px] font-mono text-text-muted/50 truncate">
                {filePath}
              </span>
            )}
          </div>
          <p className="text-xs text-text-secondary leading-relaxed line-clamp-2">
            {entry.content}
          </p>
        </div>
        {entry.score !== undefined && (
          <span className="shrink-0 text-[10px] font-mono text-teal-400/50 tabular-nums">
            {entry.score.toFixed(2)}
          </span>
        )}
      </div>
    </Card>
  );
}
