"use client";

import {
  Calendar,
  Webhook,
  Hand,
  GitPullRequest,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PipelineView } from "@/components/flows/pipeline-view";
import type { FlowTemplate, FlowCategory, TriggerType } from "@/types/flow";

// ─── Constants ───────────────────────────────────────────────────────────────

const TRIGGER_ICONS: Record<TriggerType, typeof Calendar> = {
  event: GitPullRequest,
  schedule: Calendar,
  manual: Hand,
};

const TRIGGER_LABELS: Record<TriggerType, string> = {
  event: "Event",
  schedule: "Scheduled",
  manual: "Manual",
};

const CATEGORY_STYLES: Record<FlowCategory, { bg: string; text: string; border: string }> = {
  code_review: {
    bg: "bg-blue-500/10",
    text: "text-blue-400",
    border: "border-blue-500/20",
  },
  testing: {
    bg: "bg-emerald-500/10",
    text: "text-emerald-400",
    border: "border-emerald-500/20",
  },
  deployment: {
    bg: "bg-orange-500/10",
    text: "text-orange-400",
    border: "border-orange-500/20",
  },
  project_management: {
    bg: "bg-purple-500/10",
    text: "text-purple-400",
    border: "border-purple-500/20",
  },
};

const CATEGORY_LABELS: Record<FlowCategory, string> = {
  code_review: "Code Review",
  testing: "Testing",
  deployment: "Deployment",
  project_management: "Project Mgmt",
};

// ─── Template Card ───────────────────────────────────────────────────────────

function TemplateCard({
  template,
  onSelect,
}: {
  template: FlowTemplate;
  onSelect: () => void;
}) {
  const TriggerIcon = TRIGGER_ICONS[template.trigger.type];
  const categoryStyle = CATEGORY_STYLES[template.category];

  return (
    <button
      onClick={onSelect}
      className="group flex flex-col gap-3 rounded-xl border border-dashed border-border/60 bg-muted/10 p-4 text-left transition-all hover:border-border hover:bg-muted/20"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold tracking-tight text-foreground/80 group-hover:text-foreground transition-colors leading-tight">
          {template.name}
        </span>
        <Badge
          className={cn(
            "shrink-0 text-[9px] px-1.5 py-0 h-4 rounded-sm font-medium border",
            categoryStyle.bg,
            categoryStyle.text,
            categoryStyle.border
          )}
        >
          {CATEGORY_LABELS[template.category]}
        </Badge>
      </div>

      {/* Description */}
      <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
        {template.description}
      </p>

      {/* Mini pipeline */}
      <div className="mt-auto">
        <PipelineView steps={template.steps} size="sm" />
      </div>

      {/* Footer */}
      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground/50">
        <TriggerIcon className="h-3 w-3" />
        <span>{TRIGGER_LABELS[template.trigger.type]}</span>
        {template.approval_gate_enabled && (
          <>
            <span className="text-border/30 mx-1">|</span>
            <span className="text-amber-400/60">Approval gate</span>
          </>
        )}
      </div>
    </button>
  );
}

// ─── Template Picker ─────────────────────────────────────────────────────────

interface TemplatePickerProps {
  templates: FlowTemplate[];
  onSelect: (template: FlowTemplate) => void;
}

export function TemplatePicker({ templates, onSelect }: TemplatePickerProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {templates.map((template) => (
        <TemplateCard
          key={template.id}
          template={template}
          onSelect={() => onSelect(template)}
        />
      ))}
    </div>
  );
}
