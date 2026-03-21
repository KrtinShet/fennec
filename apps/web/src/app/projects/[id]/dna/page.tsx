"use client";

import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useProject, useDecisions } from "@/hooks/use-queries";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Card, Badge, Button, CollapsibleBlock, Skeleton, SectionHeader, Tabs, ProgressBar } from "@/components/ui";
import type { Project } from "@/lib/types";

/* ─── Architecture Section ──────────────────────────────── */

function ArchitectureSection({ project }: { project: Project }) {
  const config = project.config ?? {};
  const stack = (config["stack"] as string[]) ?? [];
  const architecture = (config["architecture"] as string) ?? "Not configured";
  const patterns = (config["patterns"] as string[]) ?? [];

  return (
    <Card className="p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">Architecture Overview</h3>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Type</span>
          <p className="mt-0.5 text-sm text-text-primary">{architecture}</p>
        </div>
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Repo Path</span>
          <p className="mt-0.5 text-xs text-text-secondary font-mono truncate">{project.repoPath}</p>
        </div>
      </div>

      {stack.length > 0 && (
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Stack</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {stack.map((item) => (
              <Badge key={item} variant="outline" size="sm">{item}</Badge>
            ))}
          </div>
        </div>
      )}

      {patterns.length > 0 && (
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Patterns</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {patterns.map((p) => (
              <Badge key={p} variant="muted" size="sm">{p}</Badge>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

/* ─── Conventions Section ───────────────────────────────── */

function ConventionsSection({ project }: { project: Project }) {
  const config = project.config ?? {};
  const codeStyle = (config["codeStyle"] as string) ?? "Not configured";
  const testCommand = (config["testCommand"] as string) ?? "npm test";
  const buildCommand = (config["buildCommand"] as string) ?? "npm run build";
  const lintCommand = (config["lintCommand"] as string) ?? "npm run lint";

  return (
    <Card className="p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">Conventions</h3>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Code Style</span>
          <p className="mt-0.5 text-sm text-text-primary">{codeStyle}</p>
        </div>
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Test Command</span>
          <p className="mt-0.5 text-xs text-text-secondary font-mono">{testCommand}</p>
        </div>
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Build Command</span>
          <p className="mt-0.5 text-xs text-text-secondary font-mono">{buildCommand}</p>
        </div>
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Lint Command</span>
          <p className="mt-0.5 text-xs text-text-secondary font-mono">{lintCommand}</p>
        </div>
      </div>
    </Card>
  );
}

/* ─── Roadmap Section ───────────────────────────────────── */

interface Milestone {
  id: string;
  title: string;
  status: "pending" | "in_progress" | "completed";
}

function RoadmapSection({ project }: { project: Project }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const config = project.config ?? {};
  const milestones = ((config["roadmap"] as Milestone[]) ?? []);
  const [editing, setEditing] = useState(false);
  const [newMilestone, setNewMilestone] = useState("");
  const [saving, setSaving] = useState(false);

  const completed = milestones.filter((m) => m.status === "completed").length;
  const progress = milestones.length > 0 ? Math.round((completed / milestones.length) * 100) : 0;

  async function handleAddMilestone() {
    if (!newMilestone.trim()) return;
    setSaving(true);
    try {
      const updated = [...milestones, { id: crypto.randomUUID(), title: newMilestone.trim(), status: "pending" as const }];
      await api.projects.update(project.id, {
        config: { ...config, roadmap: updated },
      });
      void queryClient.invalidateQueries({ queryKey: ["projects", project.id] });
      setNewMilestone("");
      toast.success("Milestone added");
    } catch {
      toast.error("Failed to add milestone");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text-primary">Roadmap</h3>
        <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)}>
          {editing ? "Done" : "Edit"}
        </Button>
      </div>

      {milestones.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] text-text-muted">Progress</span>
            <span className="text-[10px] font-mono text-text-secondary tabular-nums">{progress}%</span>
          </div>
          <ProgressBar value={progress} />
        </div>
      )}

      {milestones.length === 0 ? (
        <p className="text-xs text-text-muted">No milestones defined yet.</p>
      ) : (
        <div className="space-y-1.5">
          {milestones.map((m) => (
            <div key={m.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-bg-sunken">
              <span className={`h-2 w-2 rounded-full ${
                m.status === "completed" ? "bg-teal-500" :
                m.status === "in_progress" ? "bg-teal-400 animate-pulse" :
                "bg-border-default"
              }`} />
              <span className={`flex-1 text-xs ${
                m.status === "completed" ? "text-text-muted line-through" : "text-text-primary"
              }`}>
                {m.title}
              </span>
              <Badge
                variant={m.status === "completed" ? "teal" : m.status === "in_progress" ? "teal" : "muted"}
                size="sm"
              >
                {m.status.replace("_", " ")}
              </Badge>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="flex gap-2 pt-2 border-t border-border-subtle">
          <input
            type="text"
            value={newMilestone}
            onChange={(e) => setNewMilestone(e.target.value)}
            placeholder="New milestone..."
            className="flex-1 rounded-lg border border-border-default bg-bg-surface px-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none"
            onKeyDown={(e) => { if (e.key === "Enter") void handleAddMilestone(); }}
          />
          <Button size="sm" onClick={() => void handleAddMilestone()} disabled={saving || !newMilestone.trim()}>
            Add
          </Button>
        </div>
      )}
    </Card>
  );
}

/* ─── Decisions Section ─────────────────────────────────── */

function DecisionsSection({ projectId }: { projectId: string }) {
  const { data: decisions, isLoading } = useDecisions(projectId);
  const decisionList = decisions ?? [];

  if (isLoading) {
    return <Card className="p-4"><Skeleton className="h-20 w-full" /></Card>;
  }

  return (
    <Card className="p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">Decisions</h3>

      {decisionList.length === 0 ? (
        <p className="text-xs text-text-muted">No decisions recorded yet.</p>
      ) : (
        <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
          {decisionList.slice(0, 20).map((d) => (
            <CollapsibleBlock
              key={d.id}
              title={d.title}
              badge={
                <span className="text-[10px] text-text-muted/40 font-mono tabular-nums">
                  {relativeTime(d.createdAt)}
                </span>
              }
            >
              <div className="space-y-2">
                {d.rationale && (
                  <div>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/50">Rationale</span>
                    <p className="mt-0.5 text-xs text-text-secondary whitespace-pre-wrap">{d.rationale}</p>
                  </div>
                )}
                {d.context && (
                  <div>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/50">Context</span>
                    <p className="mt-0.5 text-xs text-text-secondary whitespace-pre-wrap">{d.context}</p>
                  </div>
                )}
              </div>
            </CollapsibleBlock>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ─── Guardrails Section ────────────────────────────────── */

function GuardrailsSection({ project }: { project: Project }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const config = project.config ?? {};
  const protectedPaths = ((config["protectedPaths"] as string[]) ?? []);
  const autonomyLevel = (config["autonomyLevel"] as string) ?? "supervised";
  const [editing, setEditing] = useState(false);
  const [newPath, setNewPath] = useState("");
  const [selectedAutonomy, setSelectedAutonomy] = useState(autonomyLevel);
  const [saving, setSaving] = useState(false);

  async function handleAddPath() {
    if (!newPath.trim()) return;
    setSaving(true);
    try {
      const updated = [...protectedPaths, newPath.trim()];
      await api.projects.update(project.id, {
        config: { ...config, protectedPaths: updated },
      });
      void queryClient.invalidateQueries({ queryKey: ["projects", project.id] });
      setNewPath("");
      toast.success("Protected path added");
    } catch {
      toast.error("Failed to update guardrails");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemovePath(path: string) {
    setSaving(true);
    try {
      const updated = protectedPaths.filter((p) => p !== path);
      await api.projects.update(project.id, {
        config: { ...config, protectedPaths: updated },
      });
      void queryClient.invalidateQueries({ queryKey: ["projects", project.id] });
      toast.success("Protected path removed");
    } catch {
      toast.error("Failed to update guardrails");
    } finally {
      setSaving(false);
    }
  }

  async function handleAutonomyChange(level: string) {
    setSelectedAutonomy(level);
    try {
      await api.projects.update(project.id, {
        config: { ...config, autonomyLevel: level },
      });
      void queryClient.invalidateQueries({ queryKey: ["projects", project.id] });
      toast.success("Autonomy level updated");
    } catch {
      toast.error("Failed to update autonomy level");
    }
  }

  const autonomyLevels = ["autonomous", "supervised", "manual"];

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text-primary">Guardrails</h3>
        <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)}>
          {editing ? "Done" : "Edit"}
        </Button>
      </div>

      {/* Autonomy Level */}
      <div>
        <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Autonomy Level</span>
        <div className="mt-1.5 flex gap-2">
          {autonomyLevels.map((level) => (
            <button
              key={level}
              onClick={() => { if (editing) void handleAutonomyChange(level); }}
              disabled={!editing}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all border ${
                selectedAutonomy === level
                  ? "bg-teal-500/15 text-teal-400 border-teal-500/30"
                  : "bg-bg-sunken text-text-muted border-transparent hover:bg-bg-elevated"
              } ${!editing ? "opacity-60 cursor-default" : "cursor-pointer"}`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* Protected Paths */}
      <div>
        <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Protected Paths</span>
        {protectedPaths.length === 0 ? (
          <p className="mt-1 text-xs text-text-muted">No protected paths configured.</p>
        ) : (
          <div className="mt-1.5 space-y-1">
            {protectedPaths.map((path) => (
              <div key={path} className="flex items-center gap-2 rounded-md bg-bg-sunken px-2 py-1">
                <span className="flex-1 text-xs text-text-secondary font-mono">{path}</span>
                {editing && (
                  <button
                    onClick={() => void handleRemovePath(path)}
                    disabled={saving}
                    className="text-fennec-red-400 hover:text-fennec-red-300 transition-colors text-[10px]"
                  >
                    remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <div className="flex gap-2 pt-2 border-t border-border-subtle">
          <input
            type="text"
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="e.g., src/core/**, .env"
            className="flex-1 rounded-lg border border-border-default bg-bg-surface px-3 py-1.5 text-xs text-text-primary font-mono placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none"
            onKeyDown={(e) => { if (e.key === "Enter") void handleAddPath(); }}
          />
          <Button size="sm" onClick={() => void handleAddPath()} disabled={saving || !newPath.trim()}>
            Add
          </Button>
        </div>
      )}
    </Card>
  );
}

/* ─── DNA Page ──────────────────────────────────────────── */

export default function ProjectDnaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: project, isLoading } = useProject(id);
  const [activeTab, setActiveTab] = useState("architecture");

  const tabs = [
    { id: "architecture", label: "Architecture" },
    { id: "conventions", label: "Conventions" },
    { id: "roadmap", label: "Roadmap" },
    { id: "decisions", label: "Decisions" },
    { id: "guardrails", label: "Guardrails" },
  ];

  if (isLoading || !project) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-full" />
          <Card className="h-64 p-4"><Skeleton className="h-full w-full" /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader title="Project DNA" />

        <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />

        {activeTab === "architecture" && <ArchitectureSection project={project} />}
        {activeTab === "conventions" && <ConventionsSection project={project} />}
        {activeTab === "roadmap" && <RoadmapSection project={project} />}
        {activeTab === "decisions" && <DecisionsSection projectId={id} />}
        {activeTab === "guardrails" && <GuardrailsSection project={project} />}
      </div>
    </div>
  );
}
