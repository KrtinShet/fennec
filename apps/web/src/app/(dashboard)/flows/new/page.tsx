"use client";

import { useState, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronRight,
  Calendar,
  Hand,
  Sparkles,
  GitBranch,
  Zap,
  ShieldCheck,
  Webhook,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useGetFlows, useCreateFlow } from "@/api/flow";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import type {
  FlowTemplate,
  FlowStep,
  FlowCategory,
  TriggerConfig,
  StepType,
} from "@/types/flow";

// ─── Constants ──────────────────────────────────────────────────────────────

const TRIGGER_ICONS: Record<TriggerConfig["type"], typeof Calendar> = {
  event: Webhook,
  schedule: Calendar,
  manual: Hand,
};

const TRIGGER_LABELS: Record<TriggerConfig["type"], string> = {
  event: "Event",
  schedule: "Schedule",
  manual: "Manual",
};

const CATEGORY_LABELS: Record<FlowCategory, string> = {
  code_review: "Code Review",
  testing: "Testing",
  deployment: "Deployment",
  project_management: "Project Mgmt",
};

const CATEGORY_STYLES: Record<FlowCategory, string> = {
  code_review: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  testing: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  deployment: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  project_management: "bg-purple-500/15 text-purple-300 border-purple-500/30",
};

const STEP_STYLES: Record<StepType, { bg: string; text: string }> = {
  action: { bg: "bg-blue-500/20", text: "text-blue-300" },
  condition: { bg: "bg-amber-500/20", text: "text-amber-300" },
  ai_step: { bg: "bg-purple-500/20", text: "text-purple-300" },
};

const STEP_ICONS: Record<StepType, typeof Zap> = {
  action: Zap,
  condition: GitBranch,
  ai_step: Sparkles,
};

// ─── Mini Pipeline Preview ──────────────────────────────────────────────────

function PipelinePreview({ steps }: { steps: FlowStep[] }) {
  const sorted = [...steps].sort((a, b) => a.order - b.order);
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {sorted.map((step, i) => {
        const style = STEP_STYLES[step.type];
        const Icon = STEP_ICONS[step.type];
        return (
          <div key={step.id} className="flex items-center gap-1">
            {i > 0 && (
              <ChevronRight className="h-2.5 w-2.5 text-muted-foreground/30 shrink-0" />
            )}
            <div
              className={cn(
                "flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                style.bg,
                style.text,
              )}
            >
              <Icon className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate max-w-[80px]">{step.label}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Template Card ──────────────────────────────────────────────────────────

function TemplateCard({
  template,
  onSelect,
}: {
  template: FlowTemplate;
  onSelect: () => void;
}) {
  const TriggerIcon = TRIGGER_ICONS[template.trigger.type];
  return (
    <button onClick={onSelect} className="text-left w-full">
      <Card className="border-border/30 bg-muted/10 hover:bg-muted/20 hover:border-border/50 transition-all duration-150 h-full">
        <CardContent className="p-4 space-y-3">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground leading-tight">
              {template.name}
            </h3>
            <Badge
              variant="outline"
              className={cn(
                "text-[9px] px-1.5 py-0 shrink-0",
                CATEGORY_STYLES[template.category],
              )}
            >
              {CATEGORY_LABELS[template.category]}
            </Badge>
          </div>

          {/* Description */}
          <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
            {template.description}
          </p>

          {/* Trigger */}
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <TriggerIcon className="h-3 w-3 shrink-0" />
            <span>{TRIGGER_LABELS[template.trigger.type]} trigger</span>
          </div>

          {/* Pipeline preview */}
          <PipelinePreview steps={template.steps} />
        </CardContent>
      </Card>
    </button>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function NewFlowPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentWorkspace } = useWorkspace();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const workspaceId = currentWorkspace?.id ?? "";
  const { templates, flowsLoading: loading } = useGetFlows(projectId);
  const createFlowMutation = useCreateFlow(projectId, workspaceId);

  // Auto-select from URL ?template=id
  const preselectedId = searchParams.get("template");

  const [selectedTemplate, setSelectedTemplate] = useState<FlowTemplate | null>(
    () => {
      if (!preselectedId) return null;
      // Will be resolved once templates load
      return null;
    },
  );

  // Resolve preselected template once templates load
  const resolvedTemplate = useMemo(() => {
    if (selectedTemplate) return selectedTemplate;
    if (preselectedId && templates.length > 0) {
      const found = templates.find((t) => t.id === preselectedId);
      return found ?? null;
    }
    return null;
  }, [selectedTemplate, preselectedId, templates]);

  // If resolved from URL, sync to state
  if (resolvedTemplate && !selectedTemplate && preselectedId) {
    setSelectedTemplate(resolvedTemplate);
  }

  // Form state (pre-filled from template)
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [repo, setRepo] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [cron, setCron] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");
  const [approvalGate, setApprovalGate] = useState(true);

  // When template is selected, pre-fill form
  function selectTemplate(template: FlowTemplate) {
    setSelectedTemplate(template);
    setName(template.name);
    setDescription(template.description);
    setApprovalGate(template.approval_gate_enabled);
    setCustomInstructions("");

    // Pre-fill trigger config
    if (template.trigger.type === "event") {
      setRepo(template.trigger.repo ?? "");
      setBranchFilter(template.trigger.branches?.join(", ") ?? "");
    } else if (template.trigger.type === "schedule") {
      setCron(template.trigger.cron ?? "0 9 * * *");
    }
  }

  function goBackToTemplates() {
    setSelectedTemplate(null);
    setName("");
    setDescription("");
    setRepo("");
    setBranchFilter("");
    setCron("");
    setCustomInstructions("");
    setApprovalGate(true);
  }

  // Find AI step for instructions section
  const aiStep = selectedTemplate?.steps.find((s) => s.type === "ai_step");

  async function handleSave() {
    if (!name.trim()) return;
    const flow = await createFlowMutation.mutateAsync({
      name,
      description,
      templateId: selectedTemplate?.id,
      config: {
        trigger: selectedTemplate?.trigger,
        approvalGate,
        customInstructions: customInstructions || undefined,
      },
    });
    router.push(`/flows/${flow.id}`);
  }

  // ── View 1: Template Picker ──────────────────────────────────────────────

  if (!selectedTemplate) {
    return (
      <div className="flex flex-col h-full animate-fade-in">
        {/* Header */}
        <div className="border-b border-border/50 px-6 py-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link
              href="/flows"
              className="hover:text-foreground transition-colors"
            >
              Flows
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-foreground">New Flow</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/flows"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold text-foreground">
                Create a Flow
              </h1>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Pick a template to get started
              </p>
            </div>
          </div>
        </div>

        {/* Template Grid */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto p-6">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Templates
            </label>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                {[0, 1, 2, 3].map((i) => (
                  <Card key={i} className="border-border/30 bg-muted/10">
                    <CardContent className="p-4 space-y-3">
                      <div className="h-3 w-24 bg-muted/30 rounded animate-pulse" />
                      <div className="h-3 w-full bg-muted/20 rounded animate-pulse" />
                      <div className="h-3 w-2/3 bg-muted/20 rounded animate-pulse" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                {templates.map((t) => (
                  <TemplateCard
                    key={t.id}
                    template={t}
                    onSelect={() => selectTemplate(t)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── View 2: Configuration Form ───────────────────────────────────────────

  const TriggerIcon = TRIGGER_ICONS[selectedTemplate.trigger.type];
  const sortedSteps = [...selectedTemplate.steps].sort(
    (a, b) => a.order - b.order,
  );

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Header */}
      <div className="border-b border-border/50 px-6 py-4 space-y-1">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link
            href="/flows"
            className="hover:text-foreground transition-colors"
          >
            Flows
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">New Flow</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={goBackToTemplates}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-semibold text-foreground">
              Configure Flow
            </h1>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Based on{" "}
              <span className="text-foreground">{selectedTemplate.name}</span>{" "}
              template
            </p>
          </div>
        </div>
      </div>

      {/* Form Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto p-6 space-y-6">
          {/* ── Flow Name ──────────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Flow Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., PR Review"
              className="bg-muted/20 border-border/40 h-9 text-xs"
            />
          </div>

          {/* ── Description ────────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Description
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this flow automate?"
              rows={2}
              className="bg-muted/20 border-border/40 resize-none text-xs"
            />
          </div>

          {/* ── Trigger Config ─────────────────────────────────── */}
          <div className="space-y-2">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Trigger
            </label>
            <Card className="border-border/30">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs">
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-orange-500/15 text-orange-400">
                    <TriggerIcon className="h-3.5 w-3.5" />
                  </div>
                  <span className="font-medium text-foreground">
                    {TRIGGER_LABELS[selectedTemplate.trigger.type]} Trigger
                  </span>
                </div>

                {selectedTemplate.trigger.type === "event" && (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">
                        Repository
                      </label>
                      <Input
                        value={repo}
                        onChange={(e) => setRepo(e.target.value)}
                        placeholder="org/repo-name"
                        className="bg-muted/20 border-border/40 h-8 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">
                        Branch filter
                      </label>
                      <Input
                        value={branchFilter}
                        onChange={(e) => setBranchFilter(e.target.value)}
                        placeholder="main, develop"
                        className="bg-muted/20 border-border/40 h-8 text-xs"
                      />
                    </div>
                  </div>
                )}

                {selectedTemplate.trigger.type === "schedule" && (
                  <div className="space-y-1 pt-1">
                    <label className="text-[11px] text-muted-foreground">
                      Cron expression
                    </label>
                    <Input
                      value={cron}
                      onChange={(e) => setCron(e.target.value)}
                      placeholder="0 9 * * *"
                      className="bg-muted/20 border-border/40 h-8 text-xs font-mono"
                    />
                    <p className="text-[10px] text-muted-foreground/70">
                      Format: minute hour day month weekday &mdash; e.g. &quot;0
                      9 * * *&quot; = daily at 9am
                    </p>
                  </div>
                )}

                {selectedTemplate.trigger.type === "manual" && (
                  <p className="text-[11px] text-muted-foreground pt-1">
                    Triggered manually by a user from the flow detail page.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ── AI Instructions ────────────────────────────────── */}
          {aiStep?.ai_config && (
            <div className="space-y-2">
              <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                AI Instructions
              </label>
              <Card className="border-border/30">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-purple-500/15 text-purple-400">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                    <span className="font-medium text-foreground">
                      {aiStep.label}
                    </span>
                    <Badge
                      variant="outline"
                      className="text-[9px] px-1.5 py-0 border-purple-500/30 text-purple-300"
                    >
                      {aiStep.ai_config.persona.replace("_", " ")}
                    </Badge>
                  </div>

                  {/* Default instructions (read-only) */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">
                      Default instructions
                    </label>
                    <div className="rounded-md bg-muted/20 border border-border/30 px-3 py-2 text-[11px] text-muted-foreground leading-relaxed">
                      {aiStep.ai_config.default_instructions}
                    </div>
                  </div>

                  {/* Custom instructions (editable) */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">
                      Custom instructions{" "}
                      <span className="text-muted-foreground/50">
                        (optional)
                      </span>
                    </label>
                    <Textarea
                      value={customInstructions}
                      onChange={(e) => setCustomInstructions(e.target.value)}
                      placeholder="Add project-specific rules, ignore patterns, etc."
                      rows={3}
                      className="bg-muted/20 border-border/40 resize-none text-xs"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── Approval Gate ──────────────────────────────────── */}
          <div className="space-y-2">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Approval Gate
            </label>
            <Card className="border-border/30">
              <CardContent className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <span className="text-xs font-medium text-foreground">
                        Require approval before executing
                      </span>
                      <p className="text-[10px] text-muted-foreground">
                        Pause the flow and show a review card before running
                        actions
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={approvalGate}
                    onCheckedChange={setApprovalGate}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Pipeline Preview ───────────────────────────────── */}
          <div className="space-y-2">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Pipeline
            </label>
            <Card className="border-border/30 bg-muted/10">
              <CardContent className="px-4 py-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {sortedSteps.map((step, i) => {
                    const style = STEP_STYLES[step.type];
                    const Icon = STEP_ICONS[step.type];
                    return (
                      <div key={step.id} className="flex items-center gap-1.5">
                        {i > 0 && (
                          <ChevronRight className="h-3 w-3 text-muted-foreground/30 shrink-0" />
                        )}
                        <div
                          className={cn(
                            "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
                            style.bg,
                            style.text,
                            step.type === "action"
                              ? "border-blue-500/30"
                              : step.type === "condition"
                                ? "border-amber-500/30"
                                : "border-purple-500/30",
                          )}
                        >
                          <Icon className="h-3 w-3 shrink-0" />
                          {step.label}
                        </div>
                      </div>
                    );
                  })}
                  {approvalGate && (
                    <>
                      <ChevronRight className="h-3 w-3 text-muted-foreground/30 shrink-0" />
                      <div className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
                        <ShieldCheck className="h-3 w-3 shrink-0" />
                        Approval Gate
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="border-t border-border/50 px-6 py-3.5 flex items-center justify-between">
        <Link
          href="/flows"
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          Cancel
        </Link>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSave}
            disabled={!name.trim() || createFlowMutation.isPending}
          >
            {createFlowMutation.isPending ? "Saving..." : "Save as Draft"}
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={!name.trim() || createFlowMutation.isPending}
          >
            {createFlowMutation.isPending ? "Saving..." : "Activate"}
          </Button>
        </div>
      </div>
    </div>
  );
}
