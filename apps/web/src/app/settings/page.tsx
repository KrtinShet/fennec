"use client";

import { useState, useEffect, useCallback } from "react";
import { useHealth, useProjects, useAgents, useCostSummary, usePlugins } from "@/hooks/use-queries";
import { Card, Metric, SectionHeader, StatusDot, Badge } from "@/components/ui";
import { formatUsd } from "@/lib/format";

const NOTIFICATION_TYPES = [
  { key: "task_completed", label: "Task Completed" },
  { key: "task_failed", label: "Task Failed" },
  { key: "agent_spawned", label: "Agent Spawned" },
  { key: "agent_completed", label: "Agent Completed" },
  { key: "proposal_approved", label: "Proposal Approved" },
  { key: "proposal_rejected", label: "Proposal Rejected" },
  { key: "ci_failed", label: "CI Failed" },
  { key: "pr_created", label: "PR Created" },
  { key: "decomposition_ready", label: "Decomposition Ready" },
] as const;

const STORAGE_KEY = "fennec:notification-prefs";

type NotificationPrefs = Record<string, boolean>;

function loadNotificationPrefs(): NotificationPrefs {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as NotificationPrefs;
  } catch { /* ignore */ }
  // Default: all enabled
  const defaults: NotificationPrefs = {};
  for (const t of NOTIFICATION_TYPES) {
    defaults[t.key] = true;
  }
  return defaults;
}

function saveNotificationPrefs(prefs: NotificationPrefs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}

export default function SettingsPage() {
  const { data: health, isLoading, error } = useHealth();
  const { data: projects } = useProjects();
  const { data: agents } = useAgents();
  const { data: costSummary } = useCostSummary();
  const { data: plugins } = usePlugins();

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>({});

  useEffect(() => {
    setNotifPrefs(loadNotificationPrefs());
  }, []);

  const toggleNotifPref = useCallback((key: string) => {
    setNotifPrefs((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      saveNotificationPrefs(updated);
      return updated;
    });
  }, []);

  function formatUptime(seconds: number): string {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const mins = Math.floor(seconds / 60);
    if (mins < 60) return `${mins}m ${Math.round(seconds % 60)}s`;
    const hours = Math.floor(mins / 60);
    return `${hours}h ${mins % 60}m`;
  }

  const daemonUrl = process.env.NEXT_PUBLIC_DAEMON_URL ?? "http://localhost:4567";
  const projectList = projects ?? [];
  const agentList = agents ?? [];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
        <SectionHeader title="Settings" />

        {/* Daemon health */}
        <section>
          <SectionHeader title="Daemon Health" />
          <Card className="mt-3 p-5 space-y-4">
            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-text-muted/30 animate-pulse" />
                <span className="text-sm text-text-muted">Checking connection...</span>
              </div>
            ) : error ? (
              <div className="flex items-center gap-2">
                <StatusDot status="errored" />
                <span className="text-sm text-fennec-red-400">
                  Daemon unreachable
                </span>
                <span className="text-xs text-text-muted ml-2">
                  ({error instanceof Error ? error.message : "Connection failed"})
                </span>
              </div>
            ) : health ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <StatusDot status="active" pulse />
                  <span className="text-sm font-medium text-teal-300">
                    {health.status === "ok" ? "Healthy" : health.status}
                  </span>
                </div>
                <div className="flex items-center gap-6 flex-wrap">
                  <Metric label="PID" value={health.pid} />
                  <Metric label="Uptime" value={formatUptime(health.uptime)} />
                  <Metric label="Active Agents" value={health.activeAgents} accent="teal" />
                </div>
              </div>
            ) : null}
          </Card>
        </section>

        {/* API Configuration */}
        <section>
          <SectionHeader title="API Configuration" />
          <Card className="mt-3 p-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  Daemon URL
                </span>
                <span className="font-mono text-sm text-text-primary">{daemonUrl}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  WebSocket
                </span>
                <span className="font-mono text-sm text-text-primary">
                  {daemonUrl.replace(/^http/, "ws")}/ws/events
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  Status
                </span>
                <div className="flex items-center gap-1.5">
                  <StatusDot status={health ? "active" : error ? "errored" : "pending"} />
                  <span className="text-sm text-text-secondary">
                    {health ? "Connected" : error ? "Disconnected" : "Checking..."}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </section>

        {/* Notification Preferences */}
        <section>
          <SectionHeader title="Notification Preferences" />
          <Card className="mt-3 p-5">
            <p className="mb-4 text-[11px] text-text-muted">
              Choose which notification types appear in the notification center.
            </p>
            <div className="space-y-2">
              {NOTIFICATION_TYPES.map(({ key, label }) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 transition-colors hover:bg-bg-surface"
                >
                  <span className="text-sm text-text-primary">{label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notifPrefs[key] !== false}
                    onClick={() => toggleNotifPref(key)}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 rounded-full transition-colors ${
                      notifPrefs[key] !== false ? "bg-teal-500" : "bg-bg-elevated"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        notifPrefs[key] !== false ? "translate-x-4.5" : "translate-x-0.5"
                      } mt-0.5`}
                    />
                  </button>
                </label>
              ))}
            </div>
          </Card>
        </section>

        {/* System Overview */}
        <section>
          <SectionHeader title="System Overview" />
          <Card className="mt-3 p-5">
            <div className="flex items-center gap-6 flex-wrap">
              <Metric label="Projects" value={projectList.length} />
              <Metric label="Active Agents" value={agentList.length} accent="teal" />
              <Metric
                label="Total Cost"
                value={costSummary ? formatUsd(costSummary.totalCost) : "$0.00"}
                accent="red"
              />
            </div>
          </Card>
        </section>

        {/* Registered Plugins */}
        {plugins && Object.keys(plugins).length > 0 && (
          <section>
            <SectionHeader title="Registered Plugins" />
            <div className="mt-3 space-y-3">
              {Object.entries(plugins).map(([slot, list]) => (
                <Card key={slot} className="px-4 py-3">
                  <div className="mb-2">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      {slot}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((p) => (
                      <span
                        key={p.name}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                          p.isDefault
                            ? "bg-teal-500/20 text-teal-300 border border-teal-500/30"
                            : "bg-bg-sunken text-text-secondary border border-border-default"
                        }`}
                        title={`v${p.version}${p.isDefault ? " (default)" : ""}`}
                      >
                        {p.name}{p.isDefault ? " (default)" : ""}
                        <span className="ml-1 text-text-muted/50">v{p.version}</span>
                      </span>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Registered Projects */}
        {projectList.length > 0 && (
          <section>
            <SectionHeader title="Registered Projects" count={projectList.length} />
            <div className="mt-3 space-y-1.5">
              {projectList.map((project) => (
                <Card key={project.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {project.name}
                      </p>
                      <p className="text-[11px] font-mono text-text-muted/50 truncate">
                        {project.repoPath}
                      </p>
                    </div>
                    <Badge variant="muted" size="sm">
                      {project.id.slice(0, 8)}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Active Agents */}
        {agentList.length > 0 && (
          <section>
            <SectionHeader title="Active Agents" count={agentList.length} />
            <div className="mt-3 space-y-1.5">
              {agentList.map((agent) => (
                <Card key={agent.sessionId} className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <StatusDot status="active" pulse size="sm" />
                    <span className="font-mono text-xs text-text-primary">
                      {agent.sessionId.slice(0, 12)}
                    </span>
                    {agent.pid && (
                      <Badge variant="muted" size="sm">PID {agent.pid}</Badge>
                    )}
                    {agent.taskId && (
                      <span className="text-[11px] text-text-muted truncate flex-1 min-w-0">
                        Task: {agent.taskId.slice(0, 8)}
                      </span>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* MCP Integration */}
        <section>
          <SectionHeader title="MCP Integration" />
          <Card className="mt-3 p-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  Transport
                </span>
                <span className="text-sm text-text-primary">stdio</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  Tools
                </span>
                <span className="text-sm text-text-primary">5 tools (code-mode)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  Config
                </span>
                <span className="font-mono text-[11px] text-text-secondary">
                  ~/.claude/settings.local.json
                </span>
              </div>
            </div>
          </Card>
        </section>

        {/* Database */}
        <section>
          <SectionHeader title="Database" />
          <Card className="mt-3 p-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  Engine
                </span>
                <span className="text-sm text-text-primary">PostgreSQL 16 + pgvector</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  ORM
                </span>
                <span className="text-sm text-text-primary">Drizzle ORM</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted uppercase tracking-wider font-medium">
                  Tables
                </span>
                <span className="text-sm text-text-primary">19</span>
              </div>
            </div>
          </Card>
        </section>

        {/* Version */}
        <section>
          <Card className="p-5 text-center">
            <p className="text-[11px] text-text-muted/40">
              fennec v3.0.0
            </p>
          </Card>
        </section>
      </div>
    </div>
  );
}
