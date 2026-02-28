"use client";

import { useHealth, useProjects, useAgents, useCostSummary, usePlugins } from "@/hooks/use-queries";
import { Card, Metric, SectionHeader, StatusDot, Badge } from "@/components/ui";
import { formatUsd } from "@/lib/format";

export default function SettingsPage() {
  const { data: health, isLoading, error } = useHealth();
  const { data: projects } = useProjects();
  const { data: agents } = useAgents();
  const { data: costSummary } = useCostSummary();
  const { data: plugins } = usePlugins();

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
                <div className="h-2.5 w-2.5 rounded-full bg-cream-500/30 animate-pulse" />
                <span className="text-sm text-cream-500">Checking connection...</span>
              </div>
            ) : error ? (
              <div className="flex items-center gap-2">
                <StatusDot status="errored" />
                <span className="text-sm text-fennec-red-400">
                  Daemon unreachable
                </span>
                <span className="text-xs text-cream-500 ml-2">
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
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  Daemon URL
                </span>
                <span className="font-mono text-sm text-cream-200">{daemonUrl}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  WebSocket
                </span>
                <span className="font-mono text-sm text-cream-200">
                  {daemonUrl.replace(/^http/, "ws")}/ws/events
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  Status
                </span>
                <div className="flex items-center gap-1.5">
                  <StatusDot status={health ? "active" : error ? "errored" : "pending"} />
                  <span className="text-sm text-cream-300">
                    {health ? "Connected" : error ? "Disconnected" : "Checking..."}
                  </span>
                </div>
              </div>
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
                    <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">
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
                            : "bg-charcoal-50/30 text-cream-400 border border-charcoal-50/40"
                        }`}
                        title={`v${p.version}${p.isDefault ? " (default)" : ""}`}
                      >
                        {p.name}{p.isDefault ? " (default)" : ""}
                        <span className="ml-1 text-cream-500/50">v{p.version}</span>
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
                      <p className="text-sm font-medium text-cream-200 truncate">
                        {project.name}
                      </p>
                      <p className="text-[11px] font-mono text-cream-500/50 truncate">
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
                    <span className="font-mono text-xs text-cream-200">
                      {agent.sessionId.slice(0, 12)}
                    </span>
                    {agent.pid && (
                      <Badge variant="muted" size="sm">PID {agent.pid}</Badge>
                    )}
                    {agent.taskId && (
                      <span className="text-[11px] text-cream-500 truncate flex-1 min-w-0">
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
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  Transport
                </span>
                <span className="text-sm text-cream-200">stdio</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  Tools
                </span>
                <span className="text-sm text-cream-200">5 tools (code-mode)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  Config
                </span>
                <span className="font-mono text-[11px] text-cream-400">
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
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  Engine
                </span>
                <span className="text-sm text-cream-200">PostgreSQL 16 + pgvector</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  ORM
                </span>
                <span className="text-sm text-cream-200">Drizzle ORM</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-cream-500 uppercase tracking-wider font-medium">
                  Tables
                </span>
                <span className="text-sm text-cream-200">19</span>
              </div>
            </div>
          </Card>
        </section>

        {/* Version */}
        <section>
          <Card className="p-5 text-center">
            <p className="text-[11px] text-cream-500/40">
              fennec v3.0.0
            </p>
          </Card>
        </section>
      </div>
    </div>
  );
}
