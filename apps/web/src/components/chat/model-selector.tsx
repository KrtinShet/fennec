"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/client";
import { useWorkspace } from "@/contexts/workspace-context";
import { Bot, ChevronDown } from "lucide-react";

interface ModelInfo {
  id: string;
  name: string;
}

interface ModelsResponse {
  claude_code: ModelInfo[];
  codex: ModelInfo[];
}

interface ProjectConfig {
  id: string;
  name: string;
  executor: string;
  model: string;
  codex_model: string;
}

type Executor = "claude_code" | "codex";

const EXECUTOR_LABELS: Record<Executor, string> = {
  claude_code: "Claude Code",
  codex: "Codex",
};

export function ModelSelector() {
  const { currentWorkspace } = useWorkspace();
  const [activeProject, setActiveProject] = useState<ProjectConfig | null>(
    null,
  );
  const [models, setModels] = useState<ModelsResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Fetch available models
  useEffect(() => {
    apiClient<ModelsResponse>("/models")
      .then(setModels)
      .catch(() => {});
  }, []);

  // Fetch active project config
  useEffect(() => {
    if (!currentWorkspace) return;
    (async () => {
      try {
        const list = await apiClient<{ id: string; name: string }[]>(
          `/workspaces/${currentWorkspace.id}/projects`,
        );
        if (list.length === 0) return;
        const detail = await apiClient<ProjectConfig>(
          `/projects/${list[0].id}`,
        );
        setActiveProject(detail);
      } catch {}
    })();
  }, [currentWorkspace]);

  if (!activeProject || !models) return null;

  const executor = (activeProject.executor || "claude_code") as Executor;
  const currentModel =
    executor === "codex"
      ? activeProject.codex_model || "o4-mini"
      : activeProject.model || "claude-sonnet-4-5-20250929";
  const modelList = models[executor] || [];
  const currentModelName =
    modelList.find((m) => m.id === currentModel)?.name || currentModel;

  async function updateConfig(updates: Record<string, string>) {
    if (!activeProject) return;
    setSaving(true);
    try {
      const res = await apiClient<ProjectConfig>(
        `/projects/${activeProject.id}/config`,
        {
          method: "PATCH",
          body: JSON.stringify(updates),
        },
      );
      setActiveProject((prev) => (prev ? { ...prev, ...res } : prev));
    } catch {
    } finally {
      setSaving(false);
    }
  }

  async function switchExecutor(ex: Executor) {
    await updateConfig({ executor: ex });
  }

  async function switchModel(modelId: string) {
    const field = executor === "codex" ? "codex_model" : "model";
    await updateConfig({ [field]: modelId });
    setOpen(false);
  }

  return (
    <div className="flex items-center gap-2 px-1 py-1">
      {/* Executor toggle */}
      <div className="flex rounded-lg border border-border/50 bg-background overflow-hidden">
        {(Object.keys(EXECUTOR_LABELS) as Executor[]).map((ex) => (
          <button
            key={ex}
            disabled={saving}
            onClick={() => switchExecutor(ex)}
            className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
              executor === ex
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {EXECUTOR_LABELS[ex]}
          </button>
        ))}
      </div>

      {/* Model picker */}
      <div className="relative">
        <button
          onClick={() => setOpen(!open)}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <Bot className="h-3 w-3" />
          {currentModelName}
          <ChevronDown className="h-3 w-3 opacity-50" />
        </button>
        {open && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
            />
            <div className="absolute bottom-full left-0 mb-1 z-50 min-w-[220px] rounded-lg border border-border bg-popover p-1 shadow-lg">
              {modelList.map((m) => (
                <button
                  key={m.id}
                  onClick={() => switchModel(m.id)}
                  className={`flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-xs transition-colors ${
                    m.id === currentModel
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  }`}
                >
                  <span className="font-medium">{m.name}</span>
                  {m.name !== m.id && (
                    <span className="ml-auto font-mono text-[10px] opacity-50">
                      {m.id}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Project indicator */}
      <span className="text-[10px] text-muted-foreground/50 ml-auto">
        {activeProject.name}
      </span>
    </div>
  );
}
