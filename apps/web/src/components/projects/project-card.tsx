"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/client";
import { Project, ExecutorType, EXECUTOR_LABELS } from "@/types/project";
import { Bot, Cpu } from "lucide-react";

interface ModelInfo {
  id: string;
  name: string;
}
interface ModelsResponse {
  claude_code: ModelInfo[];
  codex: ModelInfo[];
}

const PRIORITY_LABELS: Record<number, string> = {
  1: "Critical",
  2: "High",
  3: "Medium",
  4: "Low",
  5: "Lowest",
};

const PRIORITY_VARIANTS: Record<
  number,
  "destructive" | "default" | "secondary" | "outline"
> = {
  1: "destructive",
  2: "default",
  3: "secondary",
  4: "outline",
  5: "outline",
};

interface ProjectCardProps {
  project: Project;
  onUnlink: (projectId: string) => Promise<void>;
  onUpdated?: () => void;
}

export function ProjectCard({
  project,
  onUnlink,
  onUpdated,
}: ProjectCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [detail, setDetail] = useState<Project | null>(null);
  const [models, setModels] = useState<ModelsResponse | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient<Project>(`/projects/${project.id}`)
      .then(setDetail)
      .catch(() => {});
    apiClient<ModelsResponse>("/models")
      .then(setModels)
      .catch(() => {});
  }, [project.id]);

  const executor = (detail?.executor ?? "claude_code") as ExecutorType;
  const model =
    executor === "codex"
      ? (detail?.codex_model ?? "o4-mini")
      : (detail?.model ?? "claude-sonnet-4-5-20250929");
  const modelOptions = models?.[executor] ?? [];

  async function handleConfigChange(updates: Record<string, string>) {
    setSaving(true);
    try {
      const res = await apiClient<Project>(`/projects/${project.id}/config`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
      setDetail((prev) => (prev ? { ...prev, ...res } : prev));
      onUpdated?.();
    } catch {
    } finally {
      setSaving(false);
    }
  }

  async function handleUnlink() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setUnlinking(true);
    try {
      await onUnlink(project.id);
    } finally {
      setUnlinking(false);
      setConfirming(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <CardTitle className="text-base">{project.name}</CardTitle>
            <CardDescription className="truncate font-mono text-xs">
              {project.path}
            </CardDescription>
          </div>
          <Badge variant={PRIORITY_VARIANTS[project.priority] ?? "outline"}>
            {PRIORITY_LABELS[project.priority] ?? `P${project.priority}`}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        <div className="space-y-1.5">
          <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Cpu className="h-3 w-3" /> Harness
          </label>
          <div className="flex gap-1">
            {(Object.keys(EXECUTOR_LABELS) as ExecutorType[]).map((ex) => (
              <button
                key={ex}
                disabled={saving}
                onClick={() => handleConfigChange({ executor: ex })}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  executor === ex
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {EXECUTOR_LABELS[ex]}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Bot className="h-3 w-3" /> Model
          </label>
          <select
            value={model}
            disabled={saving}
            onChange={(e) =>
              handleConfigChange({
                [executor === "codex" ? "codex_model" : "model"]:
                  e.target.value,
              })
            }
            className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {modelOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
            {modelOptions.length > 0 &&
              !modelOptions.find((m) => m.id === model) && (
                <option value={model}>{model}</option>
              )}
          </select>
        </div>
      </CardContent>

      <CardFooter className="justify-end gap-2">
        {confirming && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirming(false)}
            disabled={unlinking}
          >
            Cancel
          </Button>
        )}
        <Button
          variant={confirming ? "destructive" : "outline"}
          size="sm"
          onClick={handleUnlink}
          disabled={unlinking}
        >
          {unlinking
            ? "Unlinking..."
            : confirming
              ? "Confirm Unlink"
              : "Unlink"}
        </Button>
      </CardFooter>
    </Card>
  );
}
