"use client";

import { useMemo } from "react";
import { useDiagrams } from "@/hooks/use-queries";
import { useProject } from "@/hooks/use-queries";
import { relativeTime } from "@/lib/format";
import { Badge, Card, EmptyState } from "@/components/ui";

interface ArchitectureViewProps {
  projectId: string;
}

export function ArchitectureView({ projectId }: ArchitectureViewProps) {
  const { data: diagrams, isLoading: diagramsLoading } = useDiagrams(projectId);
  const { data: project, isLoading: projectLoading } = useProject(projectId);

  const isLoading = diagramsLoading || projectLoading;

  // Filter architecture-related diagrams
  const architectureDiagrams = useMemo(() => {
    if (!diagrams) return [];
    return diagrams.filter(
      (d) =>
        d.type === "architecture" ||
        d.type === "classDiagram" ||
        d.type === "erDiagram"
    );
  }, [diagrams]);

  // All diagrams for the complete view
  const allDiagrams = diagrams ?? [];

  // Extract tech stack from project config
  const techStack = useMemo(() => {
    if (!project?.config) return null;
    const config = project.config;
    const scanner = config["scanner"] as Record<string, unknown> | undefined;
    const stack = scanner ?? config;

    const items: { category: string; values: string[] }[] = [];

    const languages = stack["languages"] as string[] | undefined;
    if (languages?.length) items.push({ category: "Languages", values: languages });

    const frameworks = stack["frameworks"] as string[] | undefined;
    if (frameworks?.length) items.push({ category: "Frameworks", values: frameworks });

    const packageManager = stack["packageManager"] as string | undefined;
    if (packageManager) items.push({ category: "Package Manager", values: [packageManager] });

    const runtime = stack["runtime"] as string | undefined;
    if (runtime) items.push({ category: "Runtime", values: [runtime] });

    const database = stack["database"] as string | string[] | undefined;
    if (database) {
      items.push({
        category: "Database",
        values: Array.isArray(database) ? database : [database],
      });
    }

    const testing = stack["testing"] as string[] | undefined;
    if (testing?.length) items.push({ category: "Testing", values: testing });

    const tools = stack["tools"] as string[] | undefined;
    if (tools?.length) items.push({ category: "Tools", values: tools });

    return items.length > 0 ? items : null;
  }, [project]);

  // Extract modules / directory structure from project config
  const modules = useMemo(() => {
    if (!project?.config) return null;
    const config = project.config;
    const scanner = config["scanner"] as Record<string, unknown> | undefined;
    const src = scanner ?? config;

    const dirs = src["directories"] as Array<{
      path: string;
      fileCount?: number;
      loc?: number;
    }> | undefined;

    const packages = src["packages"] as Array<{
      name: string;
      path: string;
      fileCount?: number;
    }> | undefined;

    return dirs ?? packages ?? null;
  }, [project]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="h-32 animate-shimmer">{" "}</Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Tech Stack */}
      {techStack && (
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
            Tech Stack
          </h3>
          <Card className="px-4 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {techStack.map((group) => (
                <div key={group.category}>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/60">
                    {group.category}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {group.values.map((val) => (
                      <Badge key={val} variant="outline" size="sm">
                        {val}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </section>
      )}

      {/* Module / Directory Structure */}
      {modules && modules.length > 0 && (
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
            Modules
          </h3>
          <Card className="divide-y divide-border-subtle">
            {modules.map((mod, idx) => {
              const name = ("name" in mod ? mod.name : undefined) ?? ("path" in mod ? mod.path : `module-${idx}`);
              const path = "path" in mod ? mod.path : undefined;
              const fileCount = "fileCount" in mod ? mod.fileCount : undefined;
              const loc = "loc" in mod ? (mod as Record<string, unknown>)["loc"] as number | undefined : undefined;

              return (
                <div key={name} className="flex items-center justify-between px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-text-primary truncate">
                      {name}
                    </p>
                    {path && path !== name && (
                      <p className="text-[10px] text-text-muted/50 font-mono truncate">
                        {path}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {fileCount !== undefined && (
                      <span className="text-[10px] font-mono text-text-muted/50">
                        {fileCount} files
                      </span>
                    )}
                    {loc !== undefined && (
                      <span className="text-[10px] font-mono text-text-muted/50">
                        {loc.toLocaleString()} LOC
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>
        </section>
      )}

      {/* Architecture Diagrams */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
          Architecture Diagrams
          {architectureDiagrams.length > 0 && (
            <span className="ml-2 text-text-muted/40">{architectureDiagrams.length}</span>
          )}
        </h3>
        {architectureDiagrams.length === 0 ? (
          <EmptyState
            title="No architecture diagrams"
            description="Architecture diagrams will appear here when created through the documents page or via agent activity."
          />
        ) : (
          <div className="space-y-3">
            {architectureDiagrams.map((diagram) => (
              <Card key={diagram.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-text-primary">{diagram.title}</p>
                    <Badge variant="outline" size="sm">{diagram.type}</Badge>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums">
                    {relativeTime(diagram.updatedAt)}
                  </span>
                </div>
                <div className="rounded-lg border border-border-subtle bg-bg-sunken p-3 overflow-x-auto">
                  <pre className="text-[11px] text-text-secondary font-mono leading-relaxed whitespace-pre-wrap">
                    {diagram.content}
                  </pre>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* All Diagrams Summary */}
      {allDiagrams.length > architectureDiagrams.length && (
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
            Other Diagrams
            <span className="ml-2 text-text-muted/40">
              {allDiagrams.length - architectureDiagrams.length}
            </span>
          </h3>
          <div className="space-y-1.5">
            {allDiagrams
              .filter(
                (d) =>
                  d.type !== "architecture" &&
                  d.type !== "classDiagram" &&
                  d.type !== "erDiagram"
              )
              .map((diagram) => (
                <Card key={diagram.id} className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium text-text-primary">{diagram.title}</p>
                    <Badge variant="muted" size="sm">{diagram.type}</Badge>
                  </div>
                  <span className="font-mono text-[10px] text-text-muted/40 tabular-nums">
                    {relativeTime(diagram.updatedAt)}
                  </span>
                </Card>
              ))}
          </div>
        </section>
      )}

      {/* No data at all */}
      {!techStack && (!modules || modules.length === 0) && allDiagrams.length === 0 && (
        <EmptyState
          title="No architecture data available"
          description="Run a project scan to detect the tech stack and structure, or create architecture diagrams from the documents page."
        />
      )}
    </div>
  );
}
