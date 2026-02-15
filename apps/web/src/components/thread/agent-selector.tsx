"use client";

import type { AgentType } from "@/types/chat";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const AGENT_OPTIONS: {
  value: AgentType;
  label: string;
  description: string;
}[] = [
  {
    value: "claude",
    label: "Claude",
    description: "Anthropic's coding agent",
  },
  {
    value: "gemini",
    label: "Gemini",
    description: "Google's AI coding agent",
  },
  {
    value: "codex",
    label: "Codex",
    description: "OpenAI's coding agent",
  },
  {
    value: "amp",
    label: "Amp",
    description: "Sourcegraph's coding agent",
  },
  {
    value: "opencode",
    label: "OpenCode",
    description: "Open-source coding agent",
  },
];

interface AgentSelectorProps {
  value: AgentType;
  onValueChange: (value: AgentType) => void;
  disabled?: boolean;
  className?: string;
}

export function AgentSelector({
  value,
  onValueChange,
  disabled,
  className,
}: AgentSelectorProps) {
  return (
    <Select
      value={value}
      onValueChange={(v) => onValueChange(v as AgentType)}
      disabled={disabled}
    >
      <SelectTrigger className={className ?? "h-8 text-xs"}>
        <SelectValue placeholder="Select agent" />
      </SelectTrigger>
      <SelectContent>
        {AGENT_OPTIONS.map((agent) => (
          <SelectItem key={agent.value} value={agent.value} className="text-xs">
            <div className="flex flex-col">
              <span>{agent.label}</span>
              <span className="text-muted-foreground text-[10px]">
                {agent.description}
              </span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
