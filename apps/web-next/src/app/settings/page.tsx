"use client";

import { useHealth } from "@/hooks/use-queries";
import { Card, Metric, SectionHeader, StatusDot } from "@/components/ui";

export default function SettingsPage() {
  const { data: health, isLoading, error } = useHealth();

  function formatUptime(seconds: number): string {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const mins = Math.floor(seconds / 60);
    if (mins < 60) return `${mins}m ${Math.round(seconds % 60)}s`;
    const hours = Math.floor(mins / 60);
    return `${hours}h ${mins % 60}m`;
  }

  const daemonUrl = process.env.NEXT_PUBLIC_DAEMON_URL ?? "http://localhost:4567";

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
      </div>
    </div>
  );
}
