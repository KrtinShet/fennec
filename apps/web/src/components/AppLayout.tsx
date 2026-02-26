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

export function AppLayout() {
  const [view, setView] = useState<View>("dashboard");
  const { connected } = useDaemonEvents();

  return (
    <div className="flex h-screen flex-col">
      <CommandBar onNavigate={setView} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar activeView={view} onNavigate={setView} />

        <main className="flex flex-1 flex-col overflow-hidden">
          <header className="flex h-12 items-center border-b border-zinc-800 px-4">
            <h1 className="text-sm font-medium text-zinc-200 capitalize">
              {view}
            </h1>
          </header>

          {view === "dashboard" && <DashboardView />}
          {view === "projects" && <ProjectsView />}
          {view === "kanban" && <KanbanBoard />}
          {view === "activity" && <ActivityFeed />}
          {view === "agents" && <AgentView />}
          {view === "diagrams" && <DiagramsView />}
          {view === "costs" && <CostView />}
          {view === "settings" && <SettingsView />}
        </main>
      </div>

      <StatusBar connected={connected} />
    </div>
  );
}
