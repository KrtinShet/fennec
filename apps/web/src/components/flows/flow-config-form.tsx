"use client";

import { useState } from "react";
import {
  Sparkles,
  ShieldCheck,
  Calendar,
  GitPullRequest,
  Hand,
  Save,
  Zap,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { PipelineView } from "@/components/flows/pipeline-view";
import type { FlowTemplate, TriggerConfig, TriggerType } from "@/types/flow";

// ─── Constants ───────────────────────────────────────────────────────────────

const TRIGGER_ICONS: Record<TriggerType, typeof Calendar> = {
  event: GitPullRequest,
  schedule: Calendar,
  manual: Hand,
};

const TRIGGER_LABELS: Record<TriggerType, string> = {
  event: "Event-based",
  schedule: "Scheduled",
  manual: "Manual",
};

const EVENT_LABELS: Record<string, string> = {
  pr_opened: "PR Opened",
  pr_updated: "PR Updated",
  pr_merged: "PR Merged",
  push: "Push",
  issue_opened: "Issue Opened",
};

// ─── Form Component ──────────────────────────────────────────────────────────

interface FlowConfigFormProps {
  template: FlowTemplate;
  onSave: (config: {
    name: string;
    description: string;
    trigger: TriggerConfig;
    customInstructions: string;
    approvalGateEnabled: boolean;
    status: "active" | "draft";
  }) => void;
  onCancel: () => void;
}

export function FlowConfigForm({
  template,
  onSave,
  onCancel,
}: FlowConfigFormProps) {
  const [name, setName] = useState(template.name);
  const [description, setDescription] = useState(template.description);
  const [approvalGateEnabled, setApprovalGateEnabled] = useState(
    template.approval_gate_enabled,
  );

  // Trigger config
  const [repo, setRepo] = useState(template.trigger.repo ?? "");
  const [branches, setBranches] = useState(
    template.trigger.branches?.join(", ") ?? "",
  );
  const [cron, setCron] = useState(template.trigger.cron ?? "0 9 * * *");

  // AI instructions - gather from all AI steps
  const aiSteps = template.steps.filter((s) => s.type === "ai_step");
  const hasAISteps = aiSteps.length > 0;
  const defaultInstructions = aiSteps[0]?.ai_config?.default_instructions ?? "";
  const [customInstructions, setCustomInstructions] = useState(
    aiSteps[0]?.ai_config?.custom_instructions ?? "",
  );

  const TriggerIcon = TRIGGER_ICONS[template.trigger.type];

  function buildTriggerConfig(): TriggerConfig {
    const config: TriggerConfig = { type: template.trigger.type };
    if (template.trigger.type === "event") {
      config.event = template.trigger.event;
      if (repo) config.repo = repo;
      if (branches.trim()) {
        config.branches = branches
          .split(",")
          .map((b) => b.trim())
          .filter(Boolean);
      }
    } else if (template.trigger.type === "schedule") {
      config.cron = cron;
    }
    return config;
  }

  function handleSave(status: "active" | "draft") {
    onSave({
      name,
      description,
      trigger: buildTriggerConfig(),
      customInstructions,
      approvalGateEnabled,
      status,
    });
  }

  return (
    <div className="space-y-5">
      {/* Basic Info */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
              Flow Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 text-sm bg-muted/10 border-border/30"
              placeholder="Flow name"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
              Description
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[60px] text-xs bg-muted/10 border-border/30 resize-none"
              placeholder="Describe what this flow does"
            />
          </div>
        </CardContent>
      </Card>

      {/* Trigger Configuration */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <TriggerIcon className="h-3.5 w-3.5 text-orange-400" />
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
              Trigger — {TRIGGER_LABELS[template.trigger.type]}
            </span>
          </div>

          {template.trigger.type === "event" && (
            <>
              {template.trigger.event && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-medium text-muted-foreground/40">
                    Event
                  </label>
                  <div className="text-xs font-medium text-foreground/70 bg-muted/10 rounded-md border border-border/20 px-3 py-2">
                    {EVENT_LABELS[template.trigger.event] ??
                      template.trigger.event}
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-[10px] font-medium text-muted-foreground/40">
                  Repository
                </label>
                <Input
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  className="h-9 text-xs bg-muted/10 border-border/30"
                  placeholder="owner/repo"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-medium text-muted-foreground/40">
                  Branches
                </label>
                <Input
                  value={branches}
                  onChange={(e) => setBranches(e.target.value)}
                  className="h-9 text-xs bg-muted/10 border-border/30"
                  placeholder="main, develop (comma-separated)"
                />
              </div>
            </>
          )}

          {template.trigger.type === "schedule" && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-medium text-muted-foreground/40">
                Cron Expression
              </label>
              <Input
                value={cron}
                onChange={(e) => setCron(e.target.value)}
                className="h-9 text-xs font-mono bg-muted/10 border-border/30"
                placeholder="0 9 * * *"
              />
              <p className="text-[10px] text-muted-foreground/40">
                e.g. &quot;0 9 * * *&quot; = daily at 9:00 AM UTC
              </p>
            </div>
          )}

          {template.trigger.type === "manual" && (
            <p className="text-xs text-muted-foreground/50">
              Manual flows are triggered on demand from the flow detail page.
            </p>
          )}
        </CardContent>
      </Card>

      {/* AI Instructions */}
      {hasAISteps && (
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
                AI Instructions
              </span>
            </div>

            {defaultInstructions && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-medium text-muted-foreground/40">
                  Default Instructions (from template)
                </label>
                <div className="rounded-md border border-border/15 bg-muted/5 p-3">
                  <p className="text-[11px] text-muted-foreground/50 leading-relaxed whitespace-pre-wrap">
                    {defaultInstructions}
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-medium text-muted-foreground/40">
                Custom Instructions (editable)
              </label>
              <Textarea
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                className="min-h-[80px] text-xs bg-muted/10 border-border/30 resize-none"
                placeholder="Add project-specific rules, ignore certain patterns, focus areas..."
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Approval Gate */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className={cn(
                  "h-3.5 w-3.5",
                  approvalGateEnabled
                    ? "text-amber-400"
                    : "text-muted-foreground/40",
                )}
              />
              <div>
                <span className="text-xs font-medium text-foreground/80">
                  Approval Gate
                </span>
                <p className="text-[10px] text-muted-foreground/40 mt-0.5">
                  Pause for human review before executing actions
                </p>
              </div>
            </div>
            <Switch
              checked={approvalGateEnabled}
              onCheckedChange={setApprovalGateEnabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* Pipeline Preview */}
      <div className="space-y-2">
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
          Pipeline Preview
        </span>
        <PipelineView steps={template.steps} size="lg" />
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={() => handleSave("active")}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Zap className="h-3.5 w-3.5" />
          Activate
        </button>
        <button
          onClick={() => handleSave("draft")}
          className="flex items-center gap-1.5 rounded-lg border border-border/30 px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/10 hover:text-foreground"
        >
          <Save className="h-3.5 w-3.5" />
          Save as Draft
        </button>
        <button
          onClick={onCancel}
          className="text-xs font-medium text-muted-foreground/50 hover:text-muted-foreground transition-colors ml-auto"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
