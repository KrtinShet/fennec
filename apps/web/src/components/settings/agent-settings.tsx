"use client";

import { useState, useMemo } from "react";
import { Check, Eye, EyeOff, Plus, Trash2, Zap, Cpu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { SettingsSection } from "./settings-section";
import { useGetSettings, useUpdateSetting } from "@/api/settings";
import {
  useGetCredentials,
  useCreateCredential,
  useUpdateCredential,
} from "@/api/credentials";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  AGENT_PROVIDER_CONFIGS,
  type AgentProvider,
  type ProviderModel,
} from "@fennec/types";

// ─── Constants ────────────────────────────────────────────────────────────

const PROVIDER_OPTIONS: {
  value: AgentProvider;
  label: string;
  description: string;
}[] = [
  {
    value: "claude",
    label: "Claude",
    description: "Anthropic's Claude models (default)",
  },
  {
    value: "glm",
    label: "GLM (Z.AI)",
    description: "Z.AI's GLM models via Anthropic-compatible proxy",
  },
  {
    value: "minimax",
    label: "Minimax",
    description: "Minimax models via Anthropic-compatible proxy",
  },
];

const API_KEY_LABELS: Record<AgentProvider, string> = {
  claude: "Anthropic API Key",
  glm: "Z.AI API Key",
  minimax: "Minimax API Key",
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

const SLUG_OPTIONS = [
  { value: "sonnet", label: "Sonnet" },
  { value: "opus", label: "Opus" },
  { value: "haiku", label: "Haiku" },
] as const;

// ─── Types ────────────────────────────────────────────────────────────────

interface AgentSettingsProps {
  workspaceId: string;
}

interface AddModelForm {
  id: string;
  name: string;
  modelSlug: "sonnet" | "opus" | "haiku";
  speed: "fast" | "medium" | "slow";
  cost: "$" | "$$" | "$$$" | "$$$$";
}

const EMPTY_MODEL_FORM: AddModelForm = {
  id: "",
  name: "",
  modelSlug: "sonnet",
  speed: "fast",
  cost: "$$",
};

// ─── Component ────────────────────────────────────────────────────────────

export function AgentSettings({ workspaceId }: AgentSettingsProps) {
  const { settings, settingsLoading } = useGetSettings(workspaceId);
  const { credentials, credentialsLoading } = useGetCredentials(workspaceId);
  const updateSetting = useUpdateSetting();
  const createCredential = useCreateCredential();
  const updateCredential = useUpdateCredential();

  const [apiKeyValue, setApiKeyValue] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [showAddModel, setShowAddModel] = useState(false);
  const [addModelForm, setAddModelForm] =
    useState<AddModelForm>(EMPTY_MODEL_FORM);

  // Derived state
  const selectedProvider =
    (settings["agent.provider"] as AgentProvider) ?? "claude";
  const providerConfig = AGENT_PROVIDER_CONFIGS[selectedProvider];
  const defaultModel = settings["agent.defaultModel"] as string | undefined;
  const customModels =
    (settings["agent.models"] as ProviderModel[] | undefined) ?? [];

  const allModels = useMemo(
    () => [...providerConfig.defaultModels, ...customModels],
    [providerConfig.defaultModels, customModels],
  );

  // Credential for current provider
  const providerCredential = credentials.find(
    (c) => c.provider === selectedProvider,
  );

  // ─── Handlers ─────────────────────────────────────────────────────────

  function handleProviderChange(value: string) {
    updateSetting.mutate({
      workspaceId,
      key: "agent.provider",
      value,
    });
    // Reset API key input when switching providers
    setApiKeyValue("");
    setShowApiKey(false);
  }

  function handleSetDefaultModel(modelId: string) {
    updateSetting.mutate({
      workspaceId,
      key: "agent.defaultModel",
      value: modelId,
    });
  }

  function handleSaveApiKey() {
    if (!apiKeyValue.trim()) return;

    if (providerCredential) {
      updateCredential.mutate({
        id: providerCredential.id,
        workspaceId,
        value: apiKeyValue,
      });
    } else {
      createCredential.mutate({
        workspaceId,
        provider: selectedProvider,
        type: "api_key",
        value: apiKeyValue,
      });
    }
    setApiKeyValue("");
    setShowApiKey(false);
  }

  function handleAddModel() {
    if (!addModelForm.id.trim() || !addModelForm.name.trim()) return;

    const newModel: ProviderModel = {
      id: addModelForm.id,
      name: addModelForm.name,
      shortName: addModelForm.name,
      provider: selectedProvider,
      speed: addModelForm.speed,
      cost: addModelForm.cost,
      modelSlug: addModelForm.modelSlug,
    };

    updateSetting.mutate({
      workspaceId,
      key: "agent.models",
      value: [...customModels, newModel],
    });

    setAddModelForm(EMPTY_MODEL_FORM);
    setShowAddModel(false);
  }

  function handleRemoveModel(modelId: string) {
    updateSetting.mutate({
      workspaceId,
      key: "agent.models",
      value: customModels.filter((m) => m.id !== modelId),
    });
  }

  // ─── Loading ──────────────────────────────────────────────────────────

  if (settingsLoading || credentialsLoading) {
    return (
      <SettingsSection
        title="Agent Configuration"
        description="Configure AI provider, API keys, and models for your workspace."
      >
        <div className="text-muted-foreground text-xs py-4 text-center">
          Loading...
        </div>
      </SettingsSection>
    );
  }

  // ─── Render ───────────────────────────────────────────────────────────

  return (
    <SettingsSection
      title="Agent Configuration"
      description="Configure AI provider, API keys, and models for your workspace."
    >
      <div className="space-y-6">
        {/* ── Provider Selector ─────────────────────────────────────── */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">
            Provider
          </label>
          <Select value={selectedProvider} onValueChange={handleProviderChange}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROVIDER_OPTIONS.map((opt) => (
                <SelectItem
                  key={opt.value}
                  value={opt.value}
                  className="text-xs"
                >
                  <div className="flex flex-col">
                    <span>{opt.label}</span>
                    <span className="text-muted-foreground text-[10px]">
                      {opt.description}
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* ── API Key Configuration (non-claude providers) ──────────── */}
        {selectedProvider !== "claude" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">
                {API_KEY_LABELS[selectedProvider]}
              </label>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] h-4 px-1.5",
                  providerCredential
                    ? "border-green-500/30 text-green-500"
                    : "border-border/50 text-muted-foreground/50",
                )}
              >
                {providerCredential ? "Configured" : "Not configured"}
              </Badge>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  type={showApiKey ? "text" : "password"}
                  placeholder={
                    providerCredential
                      ? (providerCredential.maskedValue ?? "****")
                      : "Enter API key..."
                  }
                  value={apiKeyValue}
                  onChange={(e) => setApiKeyValue(e.target.value)}
                  className="h-8 text-xs pr-8"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showApiKey ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs px-3"
                onClick={handleSaveApiKey}
                disabled={
                  !apiKeyValue.trim() ||
                  createCredential.isPending ||
                  updateCredential.isPending
                }
              >
                Save
              </Button>
            </div>
          </div>
        )}

        {/* ── Model List ───────────────────────────────────────────── */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-muted-foreground">
              Models
            </label>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-[10px] px-2 gap-1"
              onClick={() => setShowAddModel(!showAddModel)}
            >
              <Plus className="h-3 w-3" />
              Add model
            </Button>
          </div>

          <div className="space-y-1">
            {allModels.map((model) => {
              const isDefault = defaultModel === model.id;
              const isCustom = customModels.some((m) => m.id === model.id);
              const speedCfg = SPEED_CONFIG[model.speed];

              return (
                <div
                  key={model.id}
                  className="flex items-center justify-between rounded-md border border-border/50 px-3 py-2"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-muted/50">
                      <Cpu className="h-3 w-3 text-muted-foreground" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium">
                          {model.name}
                        </span>
                        {isDefault && (
                          <Badge
                            variant="outline"
                            className="text-[9px] h-4 px-1 border-[#FF6B2B]/30 text-[#FF6B2B]"
                          >
                            Default
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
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
                          className={cn(
                            "text-[10px] font-mono",
                            COST_COLOR[model.cost],
                          )}
                        >
                          {model.cost}
                        </span>
                        <Badge
                          variant="outline"
                          className="text-[9px] h-3.5 px-1 border-border/50 text-muted-foreground"
                        >
                          {model.modelSlug}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isDefault && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[10px] px-2"
                        onClick={() => handleSetDefaultModel(model.id)}
                      >
                        Set default
                      </Button>
                    )}
                    {isDefault && (
                      <Check className="h-3.5 w-3.5 text-[#FF6B2B]" />
                    )}
                    {isCustom && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-red-400"
                        onClick={() => handleRemoveModel(model.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Add Model Form ───────────────────────────────────────── */}
        {showAddModel && (
          <div className="rounded-md border border-border/50 p-3 space-y-3">
            <span className="text-xs font-medium">Add Custom Model</span>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">
                  Model ID
                </label>
                <Input
                  className="h-7 text-xs"
                  placeholder="e.g. custom-model-1"
                  value={addModelForm.id}
                  onChange={(e) =>
                    setAddModelForm((f) => ({ ...f, id: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">
                  Display Name
                </label>
                <Input
                  className="h-7 text-xs"
                  placeholder="e.g. Custom Model"
                  value={addModelForm.name}
                  onChange={(e) =>
                    setAddModelForm((f) => ({ ...f, name: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">
                  Model Slug
                </label>
                <Select
                  value={addModelForm.modelSlug}
                  onValueChange={(v) =>
                    setAddModelForm((f) => ({
                      ...f,
                      modelSlug: v as "sonnet" | "opus" | "haiku",
                    }))
                  }
                >
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SLUG_OPTIONS.map((opt) => (
                      <SelectItem
                        key={opt.value}
                        value={opt.value}
                        className="text-xs"
                      >
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">
                  Speed
                </label>
                <Select
                  value={addModelForm.speed}
                  onValueChange={(v) =>
                    setAddModelForm((f) => ({
                      ...f,
                      speed: v as "fast" | "medium" | "slow",
                    }))
                  }
                >
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fast" className="text-xs">
                      Fast
                    </SelectItem>
                    <SelectItem value="medium" className="text-xs">
                      Medium
                    </SelectItem>
                    <SelectItem value="slow" className="text-xs">
                      Slow
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">
                  Cost
                </label>
                <Select
                  value={addModelForm.cost}
                  onValueChange={(v) =>
                    setAddModelForm((f) => ({
                      ...f,
                      cost: v as "$" | "$$" | "$$$" | "$$$$",
                    }))
                  }
                >
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="$" className="text-xs">
                      $
                    </SelectItem>
                    <SelectItem value="$$" className="text-xs">
                      $$
                    </SelectItem>
                    <SelectItem value="$$$" className="text-xs">
                      $$$
                    </SelectItem>
                    <SelectItem value="$$$$" className="text-xs">
                      $$$$
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => {
                  setShowAddModel(false);
                  setAddModelForm(EMPTY_MODEL_FORM);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={
                  !addModelForm.id.trim() ||
                  !addModelForm.name.trim() ||
                  updateSetting.isPending
                }
                onClick={handleAddModel}
              >
                Add
              </Button>
            </div>
          </div>
        )}
      </div>
    </SettingsSection>
  );
}
