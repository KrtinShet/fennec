"use client";

import type { AgentType } from "@/types/chat";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";

import { Bot } from "lucide-react";
import Image from "next/image";

// Agent logo components using actual brand logos
const ClaudeIcon = () => (
  <Image
    src="https://claude.ai/favicon.ico"
    alt="Claude"
    width={14}
    height={14}
    className="shrink-0"
    unoptimized
  />
);

const GeminiIcon = () => (
  <Image
    src="https://www.gstatic.com/lamda/images/gemini_sparkle_v002_d4735304ff6292a690345.svg"
    alt="Gemini"
    width={14}
    height={14}
    className="shrink-0"
    unoptimized
  />
);

const CodexIcon = () => (
  <Image
    src="https://openai.com/favicon.ico"
    alt="OpenAI"
    width={14}
    height={14}
    className="shrink-0"
    unoptimized
  />
);

const AmpIcon = () => (
  <Image
    src="https://sourcegraph.com/.assets/img/sourcegraph-mark.svg"
    alt="Sourcegraph"
    width={14}
    height={14}
    className="shrink-0"
    unoptimized
  />
);

const OpenCodeIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <polyline
      points="16 18 22 12 16 6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <polyline
      points="8 6 2 12 8 18"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const GlmIcon = () => <Bot className="h-3.5 w-3.5 text-blue-400 shrink-0" />;

const MinimaxIcon = () => (
  <Bot className="h-3.5 w-3.5 text-violet-400 shrink-0" />
);

export const AGENT_OPTIONS: {
  value: AgentType;
  label: string;
  description: string;
  icon: React.ComponentType;
  color: string;
}[] = [
  {
    value: "claude",
    label: "Claude",
    description: "Anthropic's coding agent",
    icon: ClaudeIcon,
    color: "text-orange-400",
  },
  {
    value: "gemini",
    label: "Gemini",
    description: "Google's AI coding agent",
    icon: GeminiIcon,
    color: "text-blue-400",
  },
  {
    value: "codex",
    label: "Codex",
    description: "OpenAI's coding agent",
    icon: CodexIcon,
    color: "text-green-400",
  },
  {
    value: "amp",
    label: "Amp",
    description: "Sourcegraph's coding agent",
    icon: AmpIcon,
    color: "text-purple-400",
  },
  {
    value: "opencode",
    label: "OpenCode",
    description: "Open-source coding agent",
    icon: OpenCodeIcon,
    color: "text-cyan-400",
  },
  {
    value: "glm",
    label: "GLM",
    description: "Z.AI's coding agent (GLM-4.7)",
    icon: GlmIcon,
    color: "text-blue-400",
  },
  {
    value: "minimax",
    label: "Minimax",
    description: "Minimax coding agent",
    icon: MinimaxIcon,
    color: "text-violet-400",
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
  const selectedAgent = AGENT_OPTIONS.find((a) => a.value === value);
  const SelectedIcon = selectedAgent?.icon;

  return (
    <Select
      value={value}
      onValueChange={(v) => onValueChange(v as AgentType)}
      disabled={disabled}
    >
      <SelectTrigger className={className ?? "h-8 text-xs"}>
        {selectedAgent && SelectedIcon ? (
          <div className="flex items-center gap-2">
            <SelectedIcon />
            <span>{selectedAgent.label}</span>
          </div>
        ) : (
          <span>Select agent</span>
        )}
      </SelectTrigger>
      <SelectContent>
        {AGENT_OPTIONS.map((agent) => {
          const Icon = agent.icon;
          return (
            <SelectItem
              key={agent.value}
              value={agent.value}
              className="text-xs"
            >
              <div className="flex items-center gap-2">
                <Icon />
                <div className="flex flex-col">
                  <span>{agent.label}</span>
                  <span className="text-muted-foreground text-[10px]">
                    {agent.description}
                  </span>
                </div>
              </div>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
