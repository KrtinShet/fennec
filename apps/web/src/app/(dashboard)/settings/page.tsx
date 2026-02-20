"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, Eye, EyeOff, GitBranch, RefreshCw } from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThemeToggle } from "@/components/settings/theme-toggle";
import { AccountTab } from "@/components/settings/account-tab";
import { BillingTab } from "@/components/settings/billing-tab";
import { SkillList } from "@/components/skills/skill-list";
import { KnowledgeList } from "@/components/knowledge/knowledge-list";
import { IntegrationList } from "@/components/integrations/integration-list";
import { PersonaList } from "@/components/personas/persona-list";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { ModelSelector } from "@/components/model-selector";
import { AgentHarnessSelector } from "@/components/agent-harness-selector";
import { AgentSettings } from "@/components/settings/agent-settings";
import type { AgentHarness as AgentHarnessType } from "@/types/task";
import {
  useGetCredentials,
  useCreateCredential,
  useUpdateCredential,
} from "@/api/credentials";

// ─── Storage ──────────────────────────────────────────────────────────────────

const STORAGE_KEY = "fennec-settings";

// ─── Types ────────────────────────────────────────────────────────────────────

interface EnvVar {
  key: string;
  value: string;
}

interface BudgetControls {
  daily: number;
  weekly: number;
  monthly: number;
  hardStop: boolean;
}

interface NotificationPrefs {
  taskCompletion: boolean;
  taskFailure: boolean;
  budgetAlerts: boolean;
  sprintCompletion: boolean;
  dailyDigest: boolean;
}

interface LinkedRepo {
  id: string;
  name: string;
  gitUrl: string;
  branch: string;
  lastSync: string;
}

interface AgentConfig {
  model: string;
  maxRetries: number;
  timeout: number;
  costLimitPerTask: number;
}

interface ProjectSettings {
  repos: LinkedRepo[];
  agentConfig: AgentConfig;
  codeStyle: string;
}

interface WorkspaceSettings {
  defaultModel: string;
  defaultModelId: string;
  defaultHarness: string;
  budget: BudgetControls;
  accentColor: string;
  envVars: EnvVar[];
  notifications: NotificationPrefs;
}

interface GlobalSettings {
  daemonUrl: string;
}

interface AppSettings {
  workspace: WorkspaceSettings;
  project: ProjectSettings;
  global: GlobalSettings;
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

const ACCENT_COLORS = [
  { name: "Orange", value: "#FF6B2B" },
  { name: "Purple", value: "#8B5CF6" },
  { name: "Cyan", value: "#06B6D4" },
  { name: "Rose", value: "#F43F5E" },
];

const AI_MODELS = [
  { value: "claude-opus", label: "Claude Opus" },
  { value: "claude-sonnet", label: "Claude Sonnet" },
  { value: "claude-haiku", label: "Claude Haiku" },
  { value: "gpt-4", label: "GPT-4" },
  { value: "codex", label: "Codex" },
];

const KEYBOARD_SHORTCUTS = [
  { keys: "⌘K", action: "Open command bar" },
  { keys: "⌘B", action: "Toggle sidebar" },
  { keys: "⌘.", action: "Toggle right panel" },
  { keys: "⌘N", action: "New thread" },
  { keys: "⌘⇧N", action: "New mission" },
  { keys: "⌘T", action: "Toggle terminal" },
  { keys: "⌘1-9", action: "Switch workspace" },
  { keys: "⌘⇧F", action: "Full screen" },
  { keys: "⌘Enter", action: "Send / Approve" },
  { keys: "Esc", action: "Close panel / dialog" },
];

const MOCK_REPOS: LinkedRepo[] = [
  {
    id: "repo-1",
    name: "fennec-api",
    gitUrl: "git@github.com:fennec/fennec-api.git",
    branch: "main",
    lastSync: "2 minutes ago",
  },
  {
    id: "repo-2",
    name: "fennec-web",
    gitUrl: "git@github.com:fennec/fennec-web.git",
    branch: "develop",
    lastSync: "15 minutes ago",
  },
  {
    id: "repo-3",
    name: "fennec-infra",
    gitUrl: "git@github.com:fennec/fennec-infra.git",
    branch: "main",
    lastSync: "1 hour ago",
  },
];

const defaults: AppSettings = {
  workspace: {
    defaultModel: "claude-sonnet",
    defaultModelId: "claude-sonnet-4-5",
    defaultHarness: "claude",
    budget: { daily: 10, weekly: 50, monthly: 150, hardStop: false },
    accentColor: "#FF6B2B",
    envVars: [],
    notifications: {
      taskCompletion: true,
      taskFailure: true,
      budgetAlerts: true,
      sprintCompletion: false,
      dailyDigest: false,
    },
  },
  project: {
    repos: MOCK_REPOS,
    agentConfig: {
      model: "claude-sonnet",
      maxRetries: 3,
      timeout: 300,
      costLimitPerTask: 0.5,
    },
    codeStyle:
      "TypeScript with strict mode. Prefer functional components, named exports. Use Tailwind CSS for styling.",
  },
  global: {
    daemonUrl: "http://localhost:7777",
  },
};

// ─── Persistence ──────────────────────────────────────────────────────────────

function loadSettings(): AppSettings {
  if (typeof window === "undefined") return defaults;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      workspace: { ...defaults.workspace, ...parsed.workspace },
      project: {
        ...defaults.project,
        ...parsed.project,
        agentConfig: {
          ...defaults.project.agentConfig,
          ...parsed.project?.agentConfig,
        },
      },
      global: { ...defaults.global, ...parsed.global },
    };
  } catch {
    return defaults;
  }
}

function saveSettings(settings: AppSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

// ─── Section Header ───────────────────────────────────────────────────────────

function SectionHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-1">
      <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
      {description && (
        <p className="text-[11px] text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

// ─── Field Label ──────────────────────────────────────────────────────────────

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
      {children}
    </label>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id ?? "";
  const [settings, setSettings] = useState<AppSettings>(defaults);
  const [mounted, setMounted] = useState(false);
  const [showAnthropicKey, setShowAnthropicKey] = useState(false);
  const [showOpenAIKey, setShowOpenAIKey] = useState(false);
  const [anthropicKeyInput, setAnthropicKeyInput] = useState("");
  const [openaiKeyInput, setOpenaiKeyInput] = useState("");
  const defaultModelId = settings.workspace.defaultModelId;
  const defaultHarness = settings.workspace.defaultHarness as AgentHarnessType;

  // Server-side credential management (replaces localStorage API key storage)
  const { credentials } = useGetCredentials(workspaceId);
  const createCredential = useCreateCredential();
  const updateCredential = useUpdateCredential();

  const anthropicCred = credentials.find((c) => c.provider === "claude");
  const openaiCred = credentials.find((c) => c.provider === "codex");

  /* eslint-disable react-hooks/set-state-in-effect -- loading persisted settings on mount */
  useEffect(() => {
    setSettings(loadSettings());
    setMounted(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const save = useCallback((next: AppSettings, message: string) => {
    setSettings(next);
    saveSettings(next);
    toast({ title: message });
  }, []);

  // ── Workspace updaters ────────────────────────────────────────────────────

  const updateWorkspace = useCallback(
    (patch: Partial<WorkspaceSettings>) => {
      const next = {
        ...settings,
        workspace: { ...settings.workspace, ...patch },
      };
      save(next, "Workspace settings saved");
    },
    [settings, save],
  );

  const updateBudget = useCallback(
    (patch: Partial<BudgetControls>) => {
      const next = {
        ...settings,
        workspace: {
          ...settings.workspace,
          budget: { ...settings.workspace.budget, ...patch },
        },
      };
      save(next, "Budget settings saved");
    },
    [settings, save],
  );

  const updateNotification = useCallback(
    (key: keyof NotificationPrefs, value: boolean) => {
      const next = {
        ...settings,
        workspace: {
          ...settings.workspace,
          notifications: { ...settings.workspace.notifications, [key]: value },
        },
      };
      save(next, "Notification preferences saved");
    },
    [settings, save],
  );

  // ── Env var handlers ──────────────────────────────────────────────────────

  const addEnvVar = useCallback(() => {
    const next = {
      ...settings,
      workspace: {
        ...settings.workspace,
        envVars: [...settings.workspace.envVars, { key: "", value: "" }],
      },
    };
    setSettings(next);
  }, [settings]);

  const updateEnvVar = useCallback(
    (index: number, field: "key" | "value", val: string) => {
      const envVars = [...settings.workspace.envVars];
      envVars[index] = { ...envVars[index], [field]: val };
      setSettings((prev) => ({
        ...prev,
        workspace: { ...prev.workspace, envVars },
      }));
    },
    [settings.workspace.envVars],
  );

  const removeEnvVar = useCallback(
    (index: number) => {
      const envVars = settings.workspace.envVars.filter((_, i) => i !== index);
      const next = {
        ...settings,
        workspace: { ...settings.workspace, envVars },
      };
      save(next, "Environment variable removed");
    },
    [settings, save],
  );

  const saveEnvVars = useCallback(() => {
    saveSettings(settings);
    toast({ title: "Environment variables saved" });
  }, [settings]);

  // ── Project updaters ──────────────────────────────────────────────────────

  const updateAgentConfig = useCallback(
    (patch: Partial<AgentConfig>) => {
      const next = {
        ...settings,
        project: {
          ...settings.project,
          agentConfig: { ...settings.project.agentConfig, ...patch },
        },
      };
      save(next, "Agent configuration saved");
    },
    [settings, save],
  );

  const updateCodeStyle = useCallback((codeStyle: string) => {
    setSettings((prev) => ({
      ...prev,
      project: { ...prev.project, codeStyle },
    }));
  }, []);

  const saveCodeStyle = useCallback(() => {
    saveSettings(settings);
    toast({ title: "Code style preferences saved" });
  }, [settings]);

  // ── Global updaters ───────────────────────────────────────────────────────

  const updateGlobal = useCallback(
    (patch: Partial<GlobalSettings>) => {
      const next = {
        ...settings,
        global: { ...settings.global, ...patch },
      };
      setSettings(next);
    },
    [settings],
  );

  const saveGlobal = useCallback(
    (message: string) => {
      saveSettings(settings);
      toast({ title: message });
    },
    [settings],
  );

  if (!mounted) return null;

  // ──────────────────────────────────────────────────────────────────────────

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 animate-fade-in max-w-3xl mx-auto">
        {/* Header */}
        <div>
          <h1 className="text-xl font-semibold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure your workspace, projects, and preferences
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="workspace" className="space-y-6">
          <TabsList>
            <TabsTrigger value="workspace">Workspace</TabsTrigger>
            <TabsTrigger value="ai">AI & Agents</TabsTrigger>
            <TabsTrigger value="personas">Personas</TabsTrigger>
            <TabsTrigger value="skills">Skills</TabsTrigger>
            <TabsTrigger value="knowledge">Knowledge</TabsTrigger>
            <TabsTrigger value="integrations">Integrations</TabsTrigger>
            <TabsTrigger value="project">Project</TabsTrigger>
            <TabsTrigger value="global">Global</TabsTrigger>
            <TabsTrigger value="billing">Billing</TabsTrigger>
            <TabsTrigger value="account">Account</TabsTrigger>
          </TabsList>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab 1: Workspace Settings                                     */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="workspace" className="space-y-6">
            {/* AI Model Default */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="AI Model Default"
                description="Default model used for new tasks in this workspace."
              />
              <div className="space-y-2">
                <FieldLabel>Model</FieldLabel>
                <Select
                  value={settings.workspace.defaultModel}
                  onValueChange={(v) => updateWorkspace({ defaultModel: v })}
                >
                  <SelectTrigger className="border-border/50 bg-card w-full max-w-xs">
                    <SelectValue placeholder="Select model" />
                  </SelectTrigger>
                  <SelectContent>
                    {AI_MODELS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Budget Controls */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-5">
              <SectionHeader
                title="Budget Controls"
                description="Set spending limits to control AI agent costs."
              />

              {/* Daily */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <FieldLabel>Daily Limit</FieldLabel>
                  <span className="text-xs font-mono text-muted-foreground">
                    ${settings.workspace.budget.daily}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Slider
                    value={[settings.workspace.budget.daily]}
                    onValueChange={([v]) => updateBudget({ daily: v })}
                    max={100}
                    step={1}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    value={settings.workspace.budget.daily}
                    onChange={(e) =>
                      updateBudget({ daily: Number(e.target.value) })
                    }
                    className="w-20 border-border/50 bg-card text-xs"
                  />
                </div>
              </div>

              {/* Weekly */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <FieldLabel>Weekly Limit</FieldLabel>
                  <span className="text-xs font-mono text-muted-foreground">
                    ${settings.workspace.budget.weekly}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Slider
                    value={[settings.workspace.budget.weekly]}
                    onValueChange={([v]) => updateBudget({ weekly: v })}
                    max={500}
                    step={5}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    value={settings.workspace.budget.weekly}
                    onChange={(e) =>
                      updateBudget({ weekly: Number(e.target.value) })
                    }
                    className="w-20 border-border/50 bg-card text-xs"
                  />
                </div>
              </div>

              {/* Monthly */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <FieldLabel>Monthly Limit</FieldLabel>
                  <span className="text-xs font-mono text-muted-foreground">
                    ${settings.workspace.budget.monthly}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Slider
                    value={[settings.workspace.budget.monthly]}
                    onValueChange={([v]) => updateBudget({ monthly: v })}
                    max={2000}
                    step={10}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    value={settings.workspace.budget.monthly}
                    onChange={(e) =>
                      updateBudget({ monthly: Number(e.target.value) })
                    }
                    className="w-20 border-border/50 bg-card text-xs"
                  />
                </div>
              </div>

              <Separator className="bg-border/30" />

              {/* Hard stop toggle */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium">Hard Stop</p>
                  <p className="text-[11px] text-muted-foreground">
                    Stop all agents when budget is exceeded instead of warning
                  </p>
                </div>
                <Switch
                  checked={settings.workspace.budget.hardStop}
                  onCheckedChange={(v) => updateBudget({ hardStop: v })}
                />
              </div>
            </div>

            {/* Workspace Color */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Workspace Color"
                description="Accent color for visual workspace differentiation."
              />
              <div className="flex items-center gap-3">
                {ACCENT_COLORS.map((color) => (
                  <button
                    key={color.value}
                    onClick={() =>
                      updateWorkspace({ accentColor: color.value })
                    }
                    className={cn(
                      "h-8 w-8 rounded-full transition-all duration-150",
                      settings.workspace.accentColor === color.value
                        ? "ring-2 ring-offset-2 ring-offset-background scale-110"
                        : "hover:scale-105 opacity-70 hover:opacity-100",
                    )}
                    style={{
                      backgroundColor: color.value,
                      ...(settings.workspace.accentColor === color.value
                        ? { boxShadow: `0 0 12px ${color.value}40` }
                        : {}),
                      ...(settings.workspace.accentColor === color.value
                        ? { ringColor: color.value }
                        : {}),
                    }}
                    title={color.name}
                  />
                ))}
              </div>
            </div>

            {/* Environment Variables */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <SectionHeader
                  title="Environment Variables"
                  description="Key-value pairs available to agents in this workspace."
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1.5"
                  onClick={addEnvVar}
                >
                  <Plus className="h-3 w-3" />
                  Add
                </Button>
              </div>

              {settings.workspace.envVars.length === 0 ? (
                <p className="text-xs text-muted-foreground/60 py-2">
                  No environment variables configured.
                </p>
              ) : (
                <div className="space-y-2">
                  {settings.workspace.envVars.map((env, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        value={env.key}
                        onChange={(e) => updateEnvVar(i, "key", e.target.value)}
                        placeholder="KEY"
                        className="flex-1 border-border/50 bg-card text-xs font-mono"
                      />
                      <Input
                        value={env.value}
                        onChange={(e) =>
                          updateEnvVar(i, "value", e.target.value)
                        }
                        placeholder="value"
                        className="flex-1 border-border/50 bg-card text-xs font-mono"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 w-9 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => removeEnvVar(i)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    size="sm"
                    className="text-xs mt-2"
                    onClick={saveEnvVars}
                  >
                    Save Variables
                  </Button>
                </div>
              )}
            </div>

            {/* Notification Preferences */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Notification Preferences"
                description="Choose which events trigger notifications."
              />
              <div className="space-y-3">
                {(
                  [
                    {
                      key: "taskCompletion" as const,
                      label: "Task completion",
                      desc: "Notify when a task finishes successfully",
                    },
                    {
                      key: "taskFailure" as const,
                      label: "Task failure",
                      desc: "Notify when a task fails or errors",
                    },
                    {
                      key: "budgetAlerts" as const,
                      label: "Budget alerts",
                      desc: "Warn when approaching budget limits",
                    },
                    {
                      key: "sprintCompletion" as const,
                      label: "Sprint completion",
                      desc: "Notify when a sprint finishes",
                    },
                    {
                      key: "dailyDigest" as const,
                      label: "Daily digest",
                      desc: "Send a daily summary of workspace activity",
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between py-1"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{item.label}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.desc}
                      </p>
                    </div>
                    <Switch
                      checked={settings.workspace.notifications[item.key]}
                      onCheckedChange={(v) => updateNotification(item.key, v)}
                    />
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab: AI & Agents                                              */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="ai" className="space-y-6">
            {/* Default Model */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Default Model"
                description="The AI model used for new tasks and threads by default."
              />
              <ModelSelector
                value={defaultModelId}
                onChange={(v) => updateWorkspace({ defaultModelId: v })}
              />
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                This sets the default model for new tasks and chat threads. You
                can override the model on individual tasks or threads.
              </p>
            </div>

            {/* Agent Provider & Models */}
            {workspaceId && <AgentSettings workspaceId={workspaceId} />}

            {/* Default Agent Harness */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Default Agent Harness"
                description="Choose which agent runtime executes your tasks."
              />
              <AgentHarnessSelector
                value={defaultHarness}
                onChange={(v) => updateWorkspace({ defaultHarness: v })}
                variant="cards"
              />
              <div className="rounded-lg border border-border/30 bg-muted/10 p-3 space-y-2">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">Claude Code</strong> --
                  Anthropic&apos;s CLI agent with MCP support, session resume,
                  and multi-file edits. Best for complex tasks.
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">Gemini CLI</strong> --
                  Google&apos;s AI agent with streaming and session resume.
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">Codex CLI</strong> --
                  OpenAI&apos;s code agent optimized for fast inline edits.
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">Amp</strong> --
                  Sourcegraph&apos;s codebase-aware agent for contextual edits.
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">OpenCode</strong> --
                  Open-source, provider-agnostic agent runtime.
                </p>
              </div>
            </div>
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab: Personas                                                 */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="personas" className="space-y-6">
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold tracking-tight">
                  Agent Personas
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Personas define agent identity, role, and behavior. The
                  default persona is applied to all new agent sessions.
                </p>
              </div>
              <PersonaList />
            </div>
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab: Skills                                                   */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="skills" className="space-y-6">
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold tracking-tight">Skills</h3>
                <p className="text-[11px] text-muted-foreground">
                  Skills guide agent behavior with rules, instructions, and
                  reusable templates. Active skills are included in every agent
                  session.
                </p>
              </div>
              <SkillList />
            </div>
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab: Knowledge                                                */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="knowledge" className="space-y-6">
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold tracking-tight">
                  Knowledge Base
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Knowledge documents provide additional context to agents
                  during task execution. Documents are injected into the agent
                  system prompt.
                </p>
              </div>
              <KnowledgeList />
            </div>
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab: Integrations                                             */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="integrations" className="space-y-6">
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <IntegrationList />
            </div>
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab 2: Project Settings                                       */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="project" className="space-y-6">
            {/* Linked Repositories */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Linked Repositories"
                description="Git repositories connected to this workspace."
              />
              <div className="space-y-2">
                {settings.project.repos.map((repo) => (
                  <div
                    key={repo.id}
                    className="flex items-center gap-3 rounded-lg border border-border/30 bg-card/50 px-4 py-3"
                  >
                    <GitBranch className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">
                        {repo.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground font-mono truncate">
                        {repo.gitUrl}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-medium">{repo.branch}</p>
                      <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <RefreshCw className="h-2.5 w-2.5" />
                        {repo.lastSync}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Agent Configuration */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-5">
              <SectionHeader
                title="Agent Configuration"
                description="Configure AI agent behavior for project tasks."
              />

              <div className="space-y-2">
                <FieldLabel>Model</FieldLabel>
                <Select
                  value={settings.project.agentConfig.model}
                  onValueChange={(v) => updateAgentConfig({ model: v })}
                >
                  <SelectTrigger className="border-border/50 bg-card w-full max-w-xs">
                    <SelectValue placeholder="Select model" />
                  </SelectTrigger>
                  <SelectContent>
                    {AI_MODELS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <FieldLabel>Max Retries</FieldLabel>
                  <Input
                    type="number"
                    value={settings.project.agentConfig.maxRetries}
                    onChange={(e) =>
                      updateAgentConfig({
                        maxRetries: Number(e.target.value),
                      })
                    }
                    min={0}
                    max={10}
                    className="border-border/50 bg-card text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel>Timeout (s)</FieldLabel>
                  <Input
                    type="number"
                    value={settings.project.agentConfig.timeout}
                    onChange={(e) =>
                      updateAgentConfig({
                        timeout: Number(e.target.value),
                      })
                    }
                    min={30}
                    className="border-border/50 bg-card text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel>Cost Limit ($)</FieldLabel>
                  <Input
                    type="number"
                    value={settings.project.agentConfig.costLimitPerTask}
                    onChange={(e) =>
                      updateAgentConfig({
                        costLimitPerTask: Number(e.target.value),
                      })
                    }
                    min={0}
                    step={0.1}
                    className="border-border/50 bg-card text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Code Style */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Code Style"
                description="Preferences for AI-generated code in this project."
              />
              <textarea
                value={settings.project.codeStyle}
                onChange={(e) => updateCodeStyle(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-border/50 bg-card px-3 py-2 text-xs font-mono placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                placeholder="Describe your preferred code style..."
              />
              <Button size="sm" className="text-xs" onClick={saveCodeStyle}>
                Save
              </Button>
            </div>
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab 3: Global Settings                                        */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="global" className="space-y-6">
            {/* API Keys */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="API Keys"
                description="Manage API keys for LLM providers. Keys are stored securely on the server."
              />

              {/* Anthropic */}
              <div className="space-y-2">
                <FieldLabel>Anthropic API Key</FieldLabel>
                <div className="font-mono text-[11px] text-muted-foreground mb-1">
                  {anthropicCred
                    ? `Current: ${anthropicCred.maskedValue ?? "****"}`
                    : "Not configured"}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type={showAnthropicKey ? "text" : "password"}
                    value={anthropicKeyInput}
                    onChange={(e) => setAnthropicKeyInput(e.target.value)}
                    placeholder="sk-ant-..."
                    className="flex-1 border-border/50 bg-card"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 p-0"
                    onClick={() => setShowAnthropicKey(!showAnthropicKey)}
                  >
                    {showAnthropicKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* OpenAI */}
              <div className="space-y-2">
                <FieldLabel>OpenAI API Key</FieldLabel>
                <div className="font-mono text-[11px] text-muted-foreground mb-1">
                  {openaiCred
                    ? `Current: ${openaiCred.maskedValue ?? "****"}`
                    : "Not configured"}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type={showOpenAIKey ? "text" : "password"}
                    value={openaiKeyInput}
                    onChange={(e) => setOpenaiKeyInput(e.target.value)}
                    placeholder="sk-..."
                    className="flex-1 border-border/50 bg-card"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 p-0"
                    onClick={() => setShowOpenAIKey(!showOpenAIKey)}
                  >
                    {showOpenAIKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              <Button
                size="sm"
                className="text-xs"
                onClick={async () => {
                  try {
                    if (anthropicKeyInput) {
                      if (anthropicCred) {
                        await updateCredential.mutateAsync({
                          id: anthropicCred.id,
                          workspaceId,
                          value: anthropicKeyInput,
                        });
                      } else {
                        await createCredential.mutateAsync({
                          workspaceId,
                          provider: "claude",
                          type: "api_key",
                          value: anthropicKeyInput,
                        });
                      }
                      setAnthropicKeyInput("");
                    }
                    if (openaiKeyInput) {
                      if (openaiCred) {
                        await updateCredential.mutateAsync({
                          id: openaiCred.id,
                          workspaceId,
                          value: openaiKeyInput,
                        });
                      } else {
                        await createCredential.mutateAsync({
                          workspaceId,
                          provider: "codex",
                          type: "api_key",
                          value: openaiKeyInput,
                        });
                      }
                      setOpenaiKeyInput("");
                    }
                    toast({ title: "API keys saved securely" });
                  } catch {
                    toast({ title: "Failed to save API keys" });
                  }
                }}
              >
                Save Keys
              </Button>
            </div>

            {/* Daemon URL */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Default Daemon URL"
                description="Connection URL for the Fennec daemon process."
              />
              <div className="space-y-2">
                <FieldLabel>URL</FieldLabel>
                <Input
                  value={settings.global.daemonUrl}
                  onChange={(e) => updateGlobal({ daemonUrl: e.target.value })}
                  placeholder="http://localhost:7777"
                  className="border-border/50 bg-card max-w-md"
                />
              </div>
              <Button
                size="sm"
                className="text-xs"
                onClick={() => saveGlobal("Daemon URL saved")}
              >
                Save
              </Button>
            </div>

            {/* Theme */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Theme"
                description="Customize the look and feel of the interface."
              />
              <ThemeToggle />
            </div>

            {/* Keyboard Shortcuts */}
            <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
              <SectionHeader
                title="Keyboard Shortcuts"
                description="Reference for available keyboard shortcuts."
              />
              <div className="space-y-1">
                {KEYBOARD_SHORTCUTS.map((shortcut) => (
                  <div
                    key={shortcut.keys}
                    className="flex items-center justify-between py-1.5 px-1"
                  >
                    <span className="text-xs text-muted-foreground">
                      {shortcut.action}
                    </span>
                    <kbd className="inline-flex h-6 items-center gap-1 rounded border border-border/50 bg-card px-2 text-[11px] font-mono font-medium text-muted-foreground">
                      {shortcut.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab: Billing                                                  */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="billing">
            <BillingTab />
          </TabsContent>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* Tab: Account                                                  */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <TabsContent value="account">
            <AccountTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
