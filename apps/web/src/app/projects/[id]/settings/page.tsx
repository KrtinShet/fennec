"use client";

import { use, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useProject, usePlugins } from "@/hooks/use-queries";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Button, Card, EmptyState, PluginSelector, SectionHeader } from "@/components/ui";

export default function ProjectSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const { data: project, isLoading } = useProject(id);
  const { data: plugins } = usePlugins();
  const toast = useToast();

  const [name, setName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [defaultAgent, setDefaultAgent] = useState<string | null | undefined>(undefined);
  const [defaultRuntime, setDefaultRuntime] = useState<string | null | undefined>(undefined);
  const [defaultWorkspace, setDefaultWorkspace] = useState<string | null | undefined>(undefined);

  if (isLoading || !project) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <EmptyState
          title="Loading project..."
          description="Fetching project settings from the daemon"
        />
      </div>
    );
  }

  const editedName = name ?? project.name;
  const nameChanged = editedName !== project.name;

  const scanResult = project.config?.["scanResult"] as Record<string, unknown> | undefined;

  // Read current execution defaults from project config
  const currentAgent = (project.config?.["defaultAgent"] as string | undefined) ?? null;
  const currentRuntime = (project.config?.["defaultRuntime"] as string | undefined) ?? null;
  const currentWorkspace = (project.config?.["defaultWorkspace"] as string | undefined) ?? null;

  const editedAgent = defaultAgent === undefined ? currentAgent : defaultAgent;
  const editedRuntime = defaultRuntime === undefined ? currentRuntime : defaultRuntime;
  const editedWorkspace = defaultWorkspace === undefined ? currentWorkspace : defaultWorkspace;

  const defaultsChanged =
    editedAgent !== currentAgent ||
    editedRuntime !== currentRuntime ||
    editedWorkspace !== currentWorkspace;

  async function handleSaveDefaults() {
    if (!defaultsChanged) return;
    setSavingDefaults(true);
    try {
      const config: Record<string, unknown> = {};
      if (editedAgent !== currentAgent) config["defaultAgent"] = editedAgent;
      if (editedRuntime !== currentRuntime) config["defaultRuntime"] = editedRuntime;
      if (editedWorkspace !== currentWorkspace) config["defaultWorkspace"] = editedWorkspace;
      await api.projects.update(id, { config });
      setDefaultAgent(undefined);
      setDefaultRuntime(undefined);
      setDefaultWorkspace(undefined);
      void queryClient.invalidateQueries({ queryKey: ["projects", id] });
      toast.success("Execution defaults saved");
    } catch {
      toast.error("Failed to save execution defaults");
    } finally {
      setSavingDefaults(false);
    }
  }

  async function handleSaveName() {
    if (!nameChanged || !editedName.trim()) return;
    setSaving(true);
    try {
      await api.projects.update(id, { name: editedName.trim() });
      setName(null);
      void queryClient.invalidateQueries({ queryKey: ["projects", id] });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Project name saved");
    } catch {
      toast.error("Failed to save project name");
    } finally {
      setSaving(false);
    }
  }

  async function handleScan() {
    setScanning(true);
    try {
      await api.projects.scan(id);
      void queryClient.invalidateQueries({ queryKey: ["projects", id] });
      toast.success("Scan complete");
    } catch {
      toast.error("Scan failed");
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-6 px-6 py-6">
        <SectionHeader title="Project Settings" />

        {/* General */}
        <Card className="space-y-5 p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            General
          </h3>

          {/* Name */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
              Project Name
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={editedName}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder-text-muted/30 outline-none focus:border-teal-500/50"
              />
              {nameChanged && (
                <Button
                  size="sm"
                  onClick={() => void handleSaveName()}
                  disabled={saving || !editedName.trim()}
                >
                  {saving ? "Saving..." : "Save"}
                </Button>
              )}
            </div>
          </div>

          {/* Repo Path */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
              Repository Path
            </label>
            <p className="rounded-lg border border-border-subtle bg-bg-page px-3 py-2 font-mono text-sm text-text-secondary">
              {project.repoPath}
            </p>
          </div>

          {/* Project ID */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
              Project ID
            </label>
            <p className="rounded-lg border border-border-subtle bg-bg-page px-3 py-2 font-mono text-xs text-text-muted">
              {project.id}
            </p>
          </div>
        </Card>

        {/* Execution Defaults */}
        <Card className="space-y-5 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Execution Defaults
            </h3>
            {defaultsChanged && (
              <Button
                size="sm"
                onClick={() => void handleSaveDefaults()}
                disabled={savingDefaults}
              >
                {savingDefaults ? "Saving..." : "Save"}
              </Button>
            )}
          </div>
          <p className="text-[11px] text-text-muted">
            Default plugins used when executing tasks in this project. Individual tasks can override these.
          </p>
          <div className="space-y-4">
            <PluginSelector
              label="Agent"
              slot="agent"
              plugins={plugins?.["agent"]}
              value={editedAgent}
              onChange={(v) => setDefaultAgent(v)}
            />
            <PluginSelector
              label="Runtime"
              slot="runtime"
              plugins={plugins?.["runtime"]}
              value={editedRuntime}
              onChange={(v) => setDefaultRuntime(v)}
            />
            <PluginSelector
              label="Workspace"
              slot="workspace"
              plugins={plugins?.["workspace"]}
              value={editedWorkspace}
              onChange={(v) => setDefaultWorkspace(v)}
            />
          </div>
        </Card>

        {/* Scan Results */}
        <Card className="space-y-5 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Tech Stack
            </h3>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleScan()}
              disabled={scanning}
            >
              {scanning ? "Scanning..." : "Scan Project"}
            </Button>
          </div>

          {scanResult ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {/* Language */}
                {!!scanResult["language"] && (
                  <Field label="Language" value={String(scanResult["language"])} />
                )}

                {/* Package Manager */}
                {!!scanResult["packageManager"] && (
                  <Field label="Package Manager" value={String(scanResult["packageManager"])} />
                )}

                {/* Test Framework */}
                {!!scanResult["testFramework"] && (
                  <Field label="Test Framework" value={String(scanResult["testFramework"])} />
                )}

                {/* Monorepo */}
                <Field label="Monorepo" value={scanResult["monorepo"] ? "Yes" : "No"} />
              </div>

              {/* Build Tools */}
              {Array.isArray(scanResult["buildTools"]) && (scanResult["buildTools"] as string[]).length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                    Build Tools
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(scanResult["buildTools"] as string[]).map((tool) => (
                      <span
                        key={tool}
                        className="rounded-full bg-bg-sunken px-2.5 py-0.5 text-[11px] font-medium text-text-secondary"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Frameworks */}
              {Array.isArray(scanResult["frameworks"]) && (scanResult["frameworks"] as string[]).length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                    Frameworks
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(scanResult["frameworks"] as string[]).map((fw) => (
                      <span
                        key={fw}
                        className="rounded-full bg-teal-500/10 px-2.5 py-0.5 text-[11px] font-medium text-teal-400"
                      >
                        {fw}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Last scanned */}
              {!!scanResult["scannedAt"] && (
                <p className="text-[10px] text-text-muted/40">
                  Last scanned {relativeTime(String(scanResult["scannedAt"]))}
                </p>
              )}
            </div>
          ) : (
            <EmptyState
              title="No scan results"
              description="Run a scan to detect your project's tech stack, frameworks, and configuration"
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleScan()}
                  disabled={scanning}
                >
                  {scanning ? "Scanning..." : "Scan Now"}
                </Button>
              }
            />
          )}
        </Card>
      </div>
    </div>
  );
}

/* ─── Helpers ──────────────────────────────────────────── */

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
        {label}
      </label>
      <p className="text-sm text-text-primary">{value}</p>
    </div>
  );
}
