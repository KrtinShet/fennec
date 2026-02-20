"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Check, ChevronDown, Cpu, Zap } from "lucide-react";

// ─── Model data ────────────────────────────────────────────────────────────

export interface AIModel {
  id: string;
  name: string;
  shortName: string;
  provider: string;
  speed: "fast" | "medium" | "slow";
  cost: "$" | "$$" | "$$$" | "$$$$";
  modelSlug?: string;
}

export const AI_MODELS: AIModel[] = [
  {
    id: "claude-sonnet-4-5",
    name: "Claude Sonnet 4.5",
    shortName: "Sonnet 4.5",
    provider: "Anthropic",
    speed: "fast",
    cost: "$$",
  },
  {
    id: "claude-opus-4-6",
    name: "Claude Opus 4.6",
    shortName: "Opus 4.6",
    provider: "Anthropic",
    speed: "medium",
    cost: "$$$$",
  },
  {
    id: "gpt-4o",
    name: "GPT-4o",
    shortName: "GPT-4o",
    provider: "OpenAI",
    speed: "fast",
    cost: "$$$",
  },
  {
    id: "o3",
    name: "o3",
    shortName: "o3",
    provider: "OpenAI",
    speed: "slow",
    cost: "$$$$",
  },
  {
    id: "gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    shortName: "Gemini 2.5",
    provider: "Google",
    speed: "fast",
    cost: "$$",
  },
];

const PROVIDER_COLORS: Record<string, string> = {
  Anthropic: "text-orange-400",
  OpenAI: "text-emerald-400",
  Google: "text-blue-400",
};

const SPEED_CONFIG: Record<string, { label: string; color: string }> = {
  fast: { label: "Fast", color: "text-emerald-400" },
  medium: { label: "Medium", color: "text-yellow-400" },
  slow: { label: "Slow", color: "text-orange-400" },
};

const COST_COLOR: Record<string, string> = {
  $: "text-emerald-400",
  $$: "text-emerald-400",
  $$$: "text-yellow-400",
  $$$$: "text-orange-400",
};

// ─── Helper to find model by ID ────────────────────────────────────────────

export function getModelById(
  id: string,
  models?: AIModel[],
): AIModel | undefined {
  return (models ?? AI_MODELS).find((m) => m.id === id);
}

// ─── Compact variant (badge only) ──────────────────────────────────────────

interface ModelBadgeProps {
  modelId?: string;
  models?: AIModel[];
  className?: string;
}

export function ModelBadge({ modelId, models, className }: ModelBadgeProps) {
  const model = modelId ? getModelById(modelId, models) : undefined;
  if (!model) return null;
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[9px] px-1.5 py-0 rounded-full border-cyan-500/30 bg-cyan-500/10 text-cyan-300 gap-1",
        className,
      )}
    >
      <Cpu className="h-2.5 w-2.5" />
      {model.shortName}
    </Badge>
  );
}

// ─── Full model selector (dropdown) ────────────────────────────────────────

interface ModelSelectorProps {
  value?: string;
  onChange: (modelId: string) => void;
  models?: AIModel[];
  variant?: "full" | "compact";
  className?: string;
}

export function ModelSelector({
  value,
  onChange,
  models,
  variant = "full",
  className,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const modelList = models ?? AI_MODELS;
  const selected = value ? getModelById(value, modelList) : undefined;

  if (variant === "compact") {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-muted/30 px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors",
              className,
            )}
          >
            <Cpu className="h-3 w-3" />
            {selected?.shortName ?? "Select model"}
            <ChevronDown className="h-2.5 w-2.5 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-1" align="start">
          <ModelList
            models={modelList}
            selected={value}
            onSelect={(id) => {
              onChange(id);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center justify-between w-full rounded-lg border border-border/50 bg-muted/20 px-3 py-2 text-sm hover:bg-muted/30 transition-colors",
            className,
          )}
        >
          <div className="flex items-center gap-2">
            <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
            {selected ? (
              <span className="text-xs font-medium">{selected.name}</span>
            ) : (
              <span className="text-xs text-muted-foreground">
                Select a model...
              </span>
            )}
          </div>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-1" align="start">
        <ModelList
          models={modelList}
          selected={value}
          onSelect={(id) => {
            onChange(id);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

// ─── Model list (shared between variants) ──────────────────────────────────

function ModelList({
  models,
  selected,
  onSelect,
}: {
  models: AIModel[];
  selected?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-0.5">
      {models.map((model) => {
        const isSelected = model.id === selected;
        const speedCfg = SPEED_CONFIG[model.speed];
        return (
          <button
            key={model.id}
            type="button"
            onClick={() => onSelect(model.id)}
            className={cn(
              "w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors",
              isSelected
                ? "bg-primary/10 text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
            )}
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-foreground">
                  {model.name}
                </span>
                {isSelected && <Check className="h-3 w-3 text-primary" />}
              </div>
              <span
                className={cn("text-[10px]", PROVIDER_COLORS[model.provider])}
              >
                {model.provider}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={cn(
                  "flex items-center gap-0.5 text-[10px]",
                  speedCfg.color,
                )}
              >
                <Zap className="h-2.5 w-2.5" />
                {speedCfg.label}
              </span>
              <span
                className={cn("text-[10px] font-mono", COST_COLOR[model.cost])}
              >
                {model.cost}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
