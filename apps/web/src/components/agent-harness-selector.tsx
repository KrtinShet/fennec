"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  Terminal,
  Code,
  Settings,
  ChevronDown,
  Check,
  Sparkles,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

// ─── Harness data ──────────────────────────────────────────────────────────

export type AgentHarnessId = "claude" | "gemini" | "codex" | "amp" | "opencode";

export interface AgentHarness {
  id: AgentHarnessId;
  name: string;
  icon: LucideIcon;
  desc: string;
}

export const AGENT_HARNESSES: AgentHarness[] = [
  {
    id: "claude",
    name: "Claude Code",
    icon: Terminal,
    desc: "Anthropic CLI agent -- multi-file tasks, MCP support, session resume",
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    icon: Sparkles,
    desc: "Google AI agent -- streaming, session resume",
  },
  {
    id: "codex",
    name: "Codex CLI",
    icon: Code,
    desc: "OpenAI code agent -- fast inline edits",
  },
  {
    id: "amp",
    name: "Amp",
    icon: Zap,
    desc: "Sourcegraph agent -- codebase-aware edits",
  },
  {
    id: "opencode",
    name: "OpenCode",
    icon: Settings,
    desc: "Open-source agent -- provider-agnostic",
  },
];

const HARNESS_COLORS: Record<
  AgentHarnessId,
  { border: string; bg: string; text: string }
> = {
  claude: {
    border: "border-orange-500/30",
    bg: "bg-orange-500/10",
    text: "text-orange-300",
  },
  gemini: {
    border: "border-blue-500/30",
    bg: "bg-blue-500/10",
    text: "text-blue-300",
  },
  codex: {
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/10",
    text: "text-emerald-300",
  },
  amp: {
    border: "border-yellow-500/30",
    bg: "bg-yellow-500/10",
    text: "text-yellow-300",
  },
  opencode: {
    border: "border-violet-500/30",
    bg: "bg-violet-500/10",
    text: "text-violet-300",
  },
};

// ─── Helpers ───────────────────────────────────────────────────────────────

export function getHarnessById(id: AgentHarnessId): AgentHarness | undefined {
  return AGENT_HARNESSES.find((h) => h.id === id);
}

// ─── Compact badge ─────────────────────────────────────────────────────────

interface HarnessBadgeProps {
  harnessId?: AgentHarnessId;
  className?: string;
}

export function HarnessBadge({ harnessId, className }: HarnessBadgeProps) {
  const harness = harnessId ? getHarnessById(harnessId) : undefined;
  if (!harness) return null;
  const colors = HARNESS_COLORS[harness.id];
  const Icon = harness.icon;
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[9px] px-1.5 py-0 rounded-full gap-1",
        colors.border,
        colors.bg,
        colors.text,
        className,
      )}
    >
      <Icon className="h-2.5 w-2.5" />
      {harness.name}
    </Badge>
  );
}

// ─── Card-style selector (radio buttons) ───────────────────────────────────

interface AgentHarnessSelectorProps {
  value?: AgentHarnessId;
  onChange: (id: AgentHarnessId) => void;
  variant?: "cards" | "compact";
  className?: string;
}

export function AgentHarnessSelector({
  value,
  onChange,
  variant = "cards",
  className,
}: AgentHarnessSelectorProps) {
  const [open, setOpen] = useState(false);

  if (variant === "compact") {
    const selected = value ? getHarnessById(value) : undefined;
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
            {selected ? (
              <>
                <selected.icon className="h-3 w-3" />
                {selected.name}
              </>
            ) : (
              <>
                <Terminal className="h-3 w-3" />
                Select agent
              </>
            )}
            <ChevronDown className="h-2.5 w-2.5 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-1" align="start">
          {AGENT_HARNESSES.map((harness) => {
            const isSelected = harness.id === value;
            const Icon = harness.icon;
            return (
              <button
                key={harness.id}
                type="button"
                onClick={() => {
                  onChange(harness.id);
                  setOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors",
                  isSelected
                    ? "bg-primary/10 text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-foreground">
                      {harness.name}
                    </span>
                    {isSelected && <Check className="h-3 w-3 text-primary" />}
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {harness.desc}
                  </span>
                </div>
              </button>
            );
          })}
        </PopoverContent>
      </Popover>
    );
  }

  // Card variant
  return (
    <div className={cn("space-y-2", className)}>
      {AGENT_HARNESSES.map((harness) => {
        const isSelected = harness.id === value;
        const Icon = harness.icon;
        const colors = HARNESS_COLORS[harness.id];
        return (
          <button
            key={harness.id}
            type="button"
            onClick={() => onChange(harness.id)}
            className={cn(
              "w-full flex items-center gap-3 rounded-lg border px-4 py-3 text-left transition-all duration-150",
              isSelected
                ? cn(
                    "border-primary/50 bg-primary/5 ring-1 ring-primary/20",
                    colors.bg,
                  )
                : "border-border/40 bg-card/50 hover:bg-muted/30 hover:border-border/60",
            )}
          >
            <div
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-lg border shrink-0",
                isSelected
                  ? cn(colors.border, colors.bg)
                  : "border-border/40 bg-muted/20",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4",
                  isSelected ? colors.text : "text-muted-foreground",
                )}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium">{harness.name}</span>
                {isSelected && (
                  <div className="h-2 w-2 rounded-full bg-primary" />
                )}
              </div>
              <span className="text-[10px] text-muted-foreground leading-snug">
                {harness.desc}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
