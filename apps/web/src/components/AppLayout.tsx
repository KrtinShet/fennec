import { useState } from "react";
import { useDaemonEvents } from "../hooks/use-daemon-events.js";
import { Sidebar, type View } from "./Sidebar.js";
import { StatusBar } from "./StatusBar.js";
import { KanbanBoard } from "./KanbanBoard.js";
import { ActivityFeed } from "./ActivityFeed.js";
import { AgentView } from "./AgentView.js";
import { DiagramsView } from "../views/mermaid/DiagramsView.js";
import { ProjectsView } from "../views/projects/ProjectsView.js";
import { SettingsView } from "../views/settings/SettingsView.js";
import { CostView } from "../views/costs/CostView.js";
import { DashboardView } from "../views/dashboard/DashboardView.js";
import { CommandBar } from "./CommandBar.js";

const VIEW_TITLES: Record<View, string> = {
  dashboard: "Command Center",
  projects: "Projects",
  pipeline: "Pipeline",
  agents: "Agents",
  activity: "Activity",
  diagrams: "Diagrams",
  costs: "Costs",
  settings: "Settings",
};

export function AppLayout() {
  const [view, setView] = useState<View>("dashboard");
  const { connected } = useDaemonEvents();

  return (
    <div className="flex h-screen flex-col bg-charcoal-400">
      <CommandBar onNavigate={setView} />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar activeView={view} onNavigate={setView} />

        <main className="flex flex-1 flex-col overflow-hidden">
          {/* Header */}
          <header className="flex h-12 items-center justify-between border-b border-charcoal-50/15 px-5">
            <div className="flex items-center gap-3">
              <h1 className="text-[13px] font-semibold text-cream-200">
                {VIEW_TITLES[view]}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              {/* Cmd+K hint */}
              <button
                onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
                className="flex items-center gap-1.5 rounded-md border border-charcoal-50/30 bg-charcoal-300 px-2.5 py-1 text-[11px] text-cream-500 transition-colors hover:border-charcoal-50/50 hover:text-cream-300"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span className="font-mono">&#8984;K</span>
              </button>
            </div>
          </header>

          {/* Content */}
          <div className="flex-1 overflow-auto bg-charcoal-400">
            {view === "dashboard" && <DashboardView />}
            {view === "projects" && <ProjectsView />}
            {view === "pipeline" && <KanbanBoard />}
            {view === "activity" && <ActivityFeed />}
            {view === "agents" && <AgentView />}
            {view === "diagrams" && <DiagramsView />}
            {view === "costs" && <CostView />}
            {view === "settings" && <SettingsView />}
          </div>
        </main>
      </div>

      <StatusBar connected={connected} />
    </div>
  );
}
