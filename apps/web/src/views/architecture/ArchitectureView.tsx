import { useMemo } from "react";
import { MermaidRenderer } from "../../components/MermaidRenderer.js";
import type { Project, Task } from "../../lib/types.js";
import { SectionHeader } from "../../components/ui/index.js";

interface ArchitectureViewProps {
  projects: Project[];
  tasks: Task[];
}

function generateArchitectureDiagram(projects: Project[], tasks: Task[]): string {
  if (projects.length === 0) {
    return `flowchart TD
    empty["No projects registered"]
    style empty fill:#282728,stroke:#404040,color:#a0a09e`;
  }

  const lines: string[] = ["flowchart TD"];

  for (const project of projects) {
    const safeId = project.id.replace(/[^a-zA-Z0-9]/g, "_");
    const projectTasks = tasks.filter((t) => t.projectId === project.id);
    const openCount = projectTasks.filter((t) => t.status === "open").length;
    const activeCount = projectTasks.filter(
      (t) => t.status === "in_progress" || t.status === "assigned",
    ).length;
    const doneCount = projectTasks.filter((t) => t.status === "done").length;

    lines.push(`    subgraph ${safeId}["${project.name}"]`);
    if (projectTasks.length > 0) {
      lines.push(
        `        ${safeId}_stats["${openCount} open | ${activeCount} active | ${doneCount} done"]`,
      );
    } else {
      lines.push(`        ${safeId}_empty["No tasks"]`);
    }
    lines.push("    end");
  }

  if (projects.length > 1) {
    for (let i = 0; i < projects.length - 1; i++) {
      const a = projects[i]!.id.replace(/[^a-zA-Z0-9]/g, "_");
      const b = projects[i + 1]!.id.replace(/[^a-zA-Z0-9]/g, "_");
      lines.push(`    ${a} ~~~ ${b}`);
    }
  }

  return lines.join("\n");
}

export function ArchitectureView({ projects, tasks }: ArchitectureViewProps) {
  const diagram = useMemo(
    () => generateArchitectureDiagram(projects, tasks),
    [projects, tasks],
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-charcoal-50/20 px-4 py-2">
        <SectionHeader title="System Architecture" />
        <p className="mt-0.5 font-mono text-[11px] text-cream-500/50">
          {projects.length} project{projects.length !== 1 ? "s" : ""} ·{" "}
          {tasks.length} task{tasks.length !== 1 ? "s" : ""}
        </p>
      </div>
      <MermaidRenderer content={diagram} className="flex-1" />
    </div>
  );
}
