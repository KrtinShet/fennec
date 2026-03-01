"use client";

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { usePanelState } from "@/hooks/use-panel";
import { useToast } from "@/hooks/use-toast";
import { usePlugins } from "@/hooks/use-queries";
import { Button, PluginSelector } from "@/components/ui";

const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
] as const;

export function CreateTaskPanel(props: Record<string, unknown>) {
  const projectId = props.projectId as string | undefined;
  const queryClient = useQueryClient();
  const { closePanel } = usePanelState();
  const toast = useToast();

  const { data: plugins } = usePlugins();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [agentPlugin, setAgentPlugin] = useState<string | null>(null);
  const [runtimePlugin, setRuntimePlugin] = useState<string | null>(null);
  const [workspacePlugin, setWorkspacePlugin] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!projectId || !title.trim()) return;
      setSaving(true);
      setError(null);
      try {
        await api.tasks.create({
          projectId,
          title: title.trim(),
          description: description.trim() || undefined,
          priority,
          agentPlugin: agentPlugin ?? undefined,
          runtimePlugin: runtimePlugin ?? undefined,
          workspacePlugin: workspacePlugin ?? undefined,
        });
        void queryClient.invalidateQueries({ queryKey: ["tasks"] });
        toast.success("Task created");
        closePanel();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to create task";
        setError(msg);
        toast.error(msg);
      } finally {
        setSaving(false);
      }
    },
    [projectId, title, description, priority, agentPlugin, runtimePlugin, workspacePlugin, queryClient, closePanel],
  );

  if (!projectId) {
    return (
      <div className="flex items-center justify-center p-8 text-sm text-text-muted">
        No project context
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4 p-5">
      {/* Title */}
      <div>
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
          Title
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs to be done?"
          autoFocus
          className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder-text-muted/30 outline-none focus:border-teal-500/50 transition-colors"
        />
      </div>

      {/* Description */}
      <div>
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
          Description
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Details, acceptance criteria, context..."
          rows={4}
          className="w-full resize-none rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder-text-muted/30 outline-none focus:border-teal-500/50 transition-colors"
        />
      </div>

      {/* Priority */}
      <div>
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
          Priority
        </label>
        <div className="flex items-center gap-1.5">
          {PRIORITIES.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPriority(p.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                priority === p.value
                  ? p.value === "high"
                    ? "bg-red-100 text-red-700 border border-red-200 dark:bg-fennec-red-500/20 dark:text-fennec-red-300 dark:border-fennec-red-500/30"
                    : p.value === "medium"
                      ? "bg-stone-200 text-stone-700 border border-stone-300 dark:bg-text-secondary/15 dark:text-text-secondary dark:border-text-secondary/30"
                      : "bg-bg-sunken text-text-secondary border border-border-default"
                  : "text-text-muted hover:text-text-secondary hover:bg-bg-sunken border border-transparent"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Plugin Overrides */}
      {plugins && (Object.keys(plugins).length > 0) && (
        <div className="border-t border-border-default pt-3">
          <label className="mb-2 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
            Plugin Overrides
          </label>
          <div className="space-y-2">
            <PluginSelector label="Agent" slot="agent" plugins={plugins["agent"]} value={agentPlugin} onChange={setAgentPlugin} />
            <PluginSelector label="Runtime" slot="runtime" plugins={plugins["runtime"]} value={runtimePlugin} onChange={setRuntimePlugin} />
            <PluginSelector label="Workspace" slot="workspace" plugins={plugins["workspace"]} value={workspacePlugin} onChange={setWorkspacePlugin} />
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <p className="text-xs text-fennec-red-400">{error}</p>
      )}

      {/* Submit */}
      <div className="flex items-center gap-2 pt-2">
        <Button type="submit" size="sm" disabled={saving || !title.trim()}>
          {saving ? "Creating..." : "Create Task"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={closePanel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
