"use client";

import { useState } from "react";
import { Bot, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SettingsSection } from "./settings-section";
import { useGetCredentials } from "@/api/credentials";
import { AGENT_OPTIONS } from "@/components/thread/agent-selector";
import type { AgentType } from "@/types/chat";

interface AgentSettingsProps {
  workspaceId: string;
  defaultAgent?: AgentType;
  onDefaultAgentChange?: (agent: AgentType) => void;
}

const AGENT_ENV_VARS: Record<AgentType, string[]> = {
  claude: ["ANTHROPIC_API_KEY"],
  gemini: ["GOOGLE_API_KEY"],
  codex: ["OPENAI_API_KEY"],
  amp: ["AMP_API_KEY"],
  opencode: [],
};

export function AgentSettings({
  workspaceId,
  defaultAgent = "claude",
  onDefaultAgentChange,
}: AgentSettingsProps) {
  const { credentials, credentialsLoading } = useGetCredentials(workspaceId);
  const [selectedDefault, setSelectedDefault] =
    useState<AgentType>(defaultAgent);

  function getCredentialStatus(agentType: AgentType) {
    const cred = credentials.find((c) => c.provider === agentType);
    if (cred) return cred.status as "valid" | "invalid" | "untested";
    if (AGENT_ENV_VARS[agentType].length === 0) return "valid";
    return null;
  }

  function handleSetDefault(agent: AgentType) {
    setSelectedDefault(agent);
    onDefaultAgentChange?.(agent);
  }

  if (credentialsLoading) {
    return (
      <SettingsSection
        title="Agent Configuration"
        description="Configure available AI agents and set the default for new threads."
      >
        <div className="text-muted-foreground text-xs py-4 text-center">
          Loading...
        </div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title="Agent Configuration"
      description="Configure available AI agents and set the default for new threads."
    >
      <div className="space-y-1">
        {AGENT_OPTIONS.map((agent) => {
          const credStatus = getCredentialStatus(agent.value);
          const isDefault = selectedDefault === agent.value;

          return (
            <div
              key={agent.value}
              className="flex items-center justify-between rounded-md border border-border/50 px-3 py-2.5"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/50">
                  <Bot className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">{agent.label}</span>
                    {isDefault && (
                      <Badge
                        variant="outline"
                        className="text-[9px] h-4 px-1 border-[#FF6B2B]/30 text-[#FF6B2B]"
                      >
                        Default
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {agent.description}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Credential status */}
                <Badge
                  variant="outline"
                  className={`text-[10px] h-4 px-1.5 ${
                    credStatus === "valid"
                      ? "border-green-500/30 text-green-500"
                      : credStatus === "untested"
                        ? "border-yellow-500/30 text-yellow-500"
                        : credStatus === "invalid"
                          ? "border-red-500/30 text-red-500"
                          : "border-border/50 text-muted-foreground/50"
                  }`}
                >
                  {credStatus
                    ? credStatus === "valid"
                      ? "Configured"
                      : credStatus === "untested"
                        ? "Untested"
                        : "Invalid"
                    : "Not configured"}
                </Badge>

                {/* Set as default button */}
                {!isDefault && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] px-2"
                    onClick={() => handleSetDefault(agent.value)}
                  >
                    Set default
                  </Button>
                )}
                {isDefault && <Check className="h-3.5 w-3.5 text-[#FF6B2B]" />}
              </div>
            </div>
          );
        })}
      </div>
    </SettingsSection>
  );
}
