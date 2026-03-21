"use client";

import { useMemo } from "react";
import { useProject } from "@/hooks/use-queries";
import { Badge, Card, EmptyState } from "@/components/ui";

interface DependencyGraphProps {
  projectId: string;
}

interface PackageDep {
  name: string;
  path?: string;
  dependencies: string[];
  devDependencies?: string[];
}

export function DependencyGraph({ projectId }: DependencyGraphProps) {
  const { data: project, isLoading } = useProject(projectId);

  // Extract dependency info from project config (populated by scanner)
  const { packages, circularDeps } = useMemo(() => {
    if (!project?.config) return { packages: [], circularDeps: [] };

    const config = project.config;
    const scanner = config["scanner"] as Record<string, unknown> | undefined;
    const src = scanner ?? config;

    // Try to find package dependency data
    const pkgs = src["packages"] as PackageDep[] | undefined;
    const deps = src["dependencies"] as Record<string, string[]> | undefined;
    const workspaceDeps = src["workspaceDependencies"] as Record<string, string[]> | undefined;

    const packageList: PackageDep[] = [];

    if (pkgs) {
      for (const pkg of pkgs) {
        packageList.push({
          name: pkg.name,
          path: pkg.path,
          dependencies: pkg.dependencies ?? [],
          devDependencies: pkg.devDependencies,
        });
      }
    } else if (deps ?? workspaceDeps) {
      const depSource = workspaceDeps ?? deps ?? {};
      for (const [name, depList] of Object.entries(depSource)) {
        packageList.push({
          name,
          dependencies: depList,
        });
      }
    }

    // Detect circular dependencies
    const circular: string[][] = [];
    const allNames = new Set(packageList.map((p) => p.name));

    for (const pkg of packageList) {
      for (const dep of pkg.dependencies) {
        if (!allNames.has(dep)) continue;
        const depPkg = packageList.find((p) => p.name === dep);
        if (depPkg?.dependencies.includes(pkg.name)) {
          const cycle = [pkg.name, dep].sort();
          const key = cycle.join(" <-> ");
          if (!circular.some((c) => c.sort().join(" <-> ") === key)) {
            circular.push(cycle);
          }
        }
      }
    }

    return { packages: packageList, circularDeps: circular };
  }, [project]);

  // Build a reverse dependency map (who depends on X)
  const dependedOnBy = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const pkg of packages) {
      for (const dep of pkg.dependencies) {
        const existing = map.get(dep) ?? [];
        existing.push(pkg.name);
        map.set(dep, existing);
      }
    }
    return map;
  }, [packages]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="h-16 animate-shimmer">{" "}</Card>
        ))}
      </div>
    );
  }

  if (packages.length === 0) {
    return (
      <EmptyState
        title="No dependency data available"
        description="Run a project scan to detect workspace packages and their dependency relationships."
      />
    );
  }

  const circularSet = new Set(circularDeps.flat());

  return (
    <div className="space-y-5">
      {/* Circular dependency warnings */}
      {circularDeps.length > 0 && (
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-2">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-fennec-red-400"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
            Circular Dependencies
          </h3>
          <div className="space-y-1.5">
            {circularDeps.map((cycle, i) => (
              <Card key={i} className="flex items-center gap-2 px-4 py-2.5">
                <Badge variant="red" size="sm" dot>circular</Badge>
                <span className="text-xs font-mono text-text-secondary">
                  {cycle.join(" <-> ")}
                </span>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Package dependency tree */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
          Package Dependencies
          <span className="ml-2 text-text-muted/40">{packages.length}</span>
        </h3>
        <div className="space-y-2">
          {packages.map((pkg) => {
            const isCircular = circularSet.has(pkg.name);
            const consumers = dependedOnBy.get(pkg.name) ?? [];

            return (
              <Card
                key={pkg.name}
                className={`px-4 py-3 ${isCircular ? "border-fennec-red-700/30" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {/* Package name */}
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-medium text-text-primary font-mono">
                        {pkg.name}
                      </p>
                      {isCircular && (
                        <Badge variant="red" size="sm">circular</Badge>
                      )}
                    </div>

                    {pkg.path && (
                      <p className="text-[10px] text-text-muted/40 font-mono mb-2">
                        {pkg.path}
                      </p>
                    )}

                    {/* Dependencies */}
                    {pkg.dependencies.length > 0 && (
                      <div className="mb-1.5">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/50">
                          Depends on
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {pkg.dependencies.map((dep) => (
                            <span
                              key={dep}
                              className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-mono ${
                                circularSet.has(dep) && pkg.dependencies.includes(dep) &&
                                packages.find((p) => p.name === dep)?.dependencies.includes(pkg.name)
                                  ? "bg-fennec-red-900/30 text-fennec-red-300 border border-fennec-red-700/30"
                                  : "bg-bg-elevated text-text-secondary"
                              }`}
                            >
                              {dep}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Used by */}
                    {consumers.length > 0 && (
                      <div>
                        <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/50">
                          Used by
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {consumers.map((c) => (
                            <span
                              key={c}
                              className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-mono bg-teal-900/20 text-teal-400/80"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Stats column */}
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[10px] font-mono text-text-muted/50">
                      {pkg.dependencies.length} dep{pkg.dependencies.length !== 1 ? "s" : ""}
                    </span>
                    {consumers.length > 0 && (
                      <span className="text-[10px] font-mono text-teal-400/50">
                        {consumers.length} consumer{consumers.length !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
