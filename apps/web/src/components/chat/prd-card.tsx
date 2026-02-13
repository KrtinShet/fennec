"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FileText,
  ChevronRight,
  CheckCircle2,
  Edit3,
  Clock,
  Target,
  Users,
  Code,
  ListChecks,
  BarChart3,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PRDDraft, PRDSection } from "@/types/chat";

const statusConfig = {
  draft: {
    label: "Draft",
    className: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  editing: {
    label: "Editing",
    className: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  approved: {
    label: "Approved",
    className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
};

const sectionConfig: Record<
  string,
  { icon: React.ElementType; label: string }
> = {
  overview: { icon: Target, label: "Overview" },
  userStories: { icon: Users, label: "User Stories" },
  technicalRequirements: { icon: Code, label: "Technical Requirements" },
  acceptanceCriteria: { icon: ListChecks, label: "Acceptance Criteria" },
  timeline: { icon: Clock, label: "Timeline" },
  successMetrics: { icon: BarChart3, label: "Success Metrics" },
};

const sectionOrder = [
  "overview",
  "userStories",
  "technicalRequirements",
  "acceptanceCriteria",
  "timeline",
  "successMetrics",
] as const;

function PRDSectionBlock({
  sectionKey,
  section,
  defaultOpen,
}: {
  sectionKey: string;
  section: PRDSection;
  defaultOpen: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const config = sectionConfig[sectionKey];
  const Icon = config?.icon ?? Target;
  const label = config?.label ?? section.title;
  const isChecklist = sectionKey === "acceptanceCriteria";

  return (
    <div className="border-t border-border/20">
      <button
        className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-accent/20"
        onClick={() => setExpanded(!expanded)}
      >
        <ChevronRight
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-transform duration-200",
            expanded && "rotate-90",
          )}
        />
        <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
        <span className="text-[13px] font-medium text-foreground/90">
          {label}
        </span>
      </button>
      <div
        className={cn(
          "grid transition-all duration-300 ease-in-out",
          expanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="px-4 pb-3 pl-11 space-y-2">
            {section.content && (
              <p className="text-xs leading-relaxed text-muted-foreground whitespace-pre-wrap">
                {section.content}
              </p>
            )}
            {section.items && section.items.length > 0 && (
              <ul className="space-y-1">
                {section.items.map((item, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-muted-foreground"
                  >
                    {isChecklist ? (
                      <div className="mt-[5px] h-3 w-3 shrink-0 rounded border border-muted-foreground/20 bg-white/[0.02]" />
                    ) : (
                      <span className="text-muted-foreground/40 shrink-0 mt-px">
                        •
                      </span>
                    )}
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface PRDCardProps {
  prd: PRDDraft;
  onApprove?: () => void;
  onEdit?: () => void;
  onDismiss?: () => void;
}

export function PRDCard({ prd, onApprove, onEdit, onDismiss }: PRDCardProps) {
  const [dismissed, setDismissed] = useState(false);
  const [approved, setApproved] = useState(prd.status === "approved");
  const status = approved ? statusConfig.approved : statusConfig[prd.status];
  const isResolved = dismissed || approved;

  const handleApprove = () => {
    setApproved(true);
    onApprove?.();
  };

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  return (
    <div
      className={cn(
        "my-3 w-full rounded-2xl border overflow-hidden transition-all duration-500 relative",
        "bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm",
        !isResolved && "border-primary/15 shadow-sm",
        approved &&
          "border-emerald-500/25 shadow-[0_0_24px_oklch(0.65_0.15_160/0.06)]",
        dismissed && "border-muted/50 bg-muted/20 opacity-60",
      )}
    >
      <div className="absolute inset-0 rounded-2xl pointer-events-none bg-gradient-to-br from-white/[0.03] to-transparent" />

      {/* Header */}
      <div className="relative px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10">
              <FileText className="h-3.5 w-3.5 text-primary/70" />
            </div>
            <Badge
              variant="outline"
              className="text-[11px] font-medium border-border/40 bg-background/50"
            >
              PRD
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] px-1.5 py-0 font-medium",
                status.className,
              )}
            >
              {approved ? "Approved" : status.label}
            </Badge>
          </div>
          {approved && (
            <div className="flex items-center gap-1.5 text-emerald-500 animate-fade-in">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-semibold">Approved</span>
            </div>
          )}
        </div>
        <p
          className={cn(
            "text-sm font-semibold leading-relaxed transition-all duration-300",
            dismissed && "line-through text-muted-foreground/60",
          )}
        >
          {prd.title}
        </p>
        <div className="flex items-center gap-3 mt-1.5">
          <span className="text-[11px] text-muted-foreground/50">
            {prd.projectName}
          </span>
          {prd.source && (
            <span className="text-[11px] text-muted-foreground/40 flex items-center gap-1">
              <FileText className="h-3 w-3" />
              {prd.source}
            </span>
          )}
          {prd.generatedAt && (
            <span className="text-[11px] text-muted-foreground/40 flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {new Date(prd.generatedAt).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>
      </div>

      {/* Collapsible Sections */}
      <div className="relative">
        {sectionOrder.map((key, i) => {
          const section = prd.sections[key];
          if (!section) return null;
          return (
            <PRDSectionBlock
              key={key}
              sectionKey={key}
              section={section}
              defaultOpen={i === 0}
            />
          );
        })}
      </div>

      {/* Footer Actions */}
      {!isResolved && (
        <div className="relative border-t border-border/30 px-4 py-3 flex items-center gap-2 bg-white/[0.01]">
          <Button
            size="sm"
            onClick={() => onEdit?.()}
            className={cn(
              "h-8 px-4 text-xs font-medium rounded-xl transition-all duration-200",
              "bg-orange-600 text-white hover:bg-orange-500 hover:shadow-md active:scale-[0.97]",
            )}
          >
            <Edit3 className="mr-1.5 h-3 w-3" />
            Edit via Chat
          </Button>
          <Button
            size="sm"
            onClick={handleApprove}
            className={cn(
              "h-8 px-4 text-xs font-medium rounded-xl transition-all duration-200",
              "bg-emerald-600 text-white hover:bg-emerald-500 hover:shadow-md active:scale-[0.97]",
            )}
          >
            <CheckCircle2 className="mr-1.5 h-3 w-3" />
            Approve PRD
          </Button>
          <div className="flex-1" />
          <Button
            size="sm"
            variant="ghost"
            onClick={handleDismiss}
            className={cn(
              "h-8 px-3 text-xs font-medium text-muted-foreground/60 rounded-xl transition-all duration-200",
              "hover:bg-destructive/10 hover:text-destructive active:scale-[0.97]",
            )}
          >
            <X className="mr-1 h-3 w-3" />
            Dismiss
          </Button>
        </div>
      )}
    </div>
  );
}
