import { useState, useMemo } from "react";
import { useDaemonEvents } from "../hooks/use-daemon-events.js";
import { usePolling } from "../hooks/use-polling.js";
import { ProjectContext } from "../hooks/useProject.js";
import { PanelProvider, usePanelState } from "../hooks/usePanelState.js";
import { api } from "../lib/api.js";
import type { View, Project } from "../lib/types.js";
import { Sidebar } from "./Sidebar.js";
import { StatusBar } from "./StatusBar.js";
import { ProjectsView } from "../views/projects/ProjectsView.js";
import { SettingsView } from "../views/settings/SettingsView.js";
import { MissionControlView } from "../views/mission-control/MissionControlView.js";
import { ProjectCockpitView } from "../views/project-cockpit/ProjectCockpitView.js";
import { AgentTheaterPanel } from "./panels/AgentTheaterPanel.js";
import { TaskDetailPanel } from "./panels/TaskDetailPanel.js";
import { IdeaWizardPanel } from "./panels/IdeaWizardPanel.js";
import { CommandBar } from "./CommandBar.js";

const VIEW_TITLES: Record<View, string> = {
  "mission-control": "Mission Control",
  "project-cockpit": "Project Cockpit",
  projects: "Projects",
  settings: "Settings",
};

function PanelOverlays() {
  const { panel, closePanel } = usePanelState();
  if (panel.type === "none") return null;

  return (
    <>
      {panel.type === "agent-theater" && panel.sessionId && (
        <AgentTheaterPanel sessionId={panel.sessionId} onClose={closePanel} />
      )}
      {panel.type === "task-detail" && panel.taskId && (
        <TaskDetailPanel taskId={panel.taskId} onClose={closePanel} />
      )}
      {panel.type === "idea-wizard" && panel.projectId && (
        <IdeaWizardPanel ideaId={panel.ideaId} projectId={panel.projectId} onClose={closePanel} />
      )}
    </>
  );
}

export function AppLayout() {
  const [view, setView] = useState<View>("mission-control");
  const [project, setProject] = useState<Project | null>(null);
  const { connected } = useDaemonEvents();
  const { data: projects } = usePolling(() => api.projects.list(), 15_000);

  const projectContext = useMemo(
    () => ({
      project,
      projectId: project?.id ?? null,
      setProject: (p: Project | null) => {
        setProject(p);
        if (!p) setView("mission-control");
      },
    }),
    [project],
  );

  function handleNavigate(v: View) {
    setView(v);
  }

  function handleProjectSelect(p: Project) {
    setProject(p);
    setView("project-cockpit");
  }

  const projectList = (projects as Project[] | null) ?? [];

  return (
    <ProjectContext.Provider value={projectContext}>
      <PanelProvider>
        <div className="flex h-screen flex-col bg-charcoal-400">
          <CommandBar onNavigate={handleNavigate} />

          <div className="flex flex-1 overflow-hidden">
            <Sidebar activeView={view} onNavigate={handleNavigate} projects={projectList} />

            <main className="flex flex-1 flex-col overflow-hidden">
              {/* Header */}
              <header className="flex h-12 items-center justify-between border-b border-charcoal-50/15 px-5">
                <div className="flex items-center gap-3">
                  {/* Breadcrumb */}
                  {project && view === "project-cockpit" && (
                    <>
                      <button
                        onClick={() => { setProject(null); setView("mission-control"); }}
                        className="text-[12px] text-cream-500 hover:text-cream-300 transition-colors"
                      >
                        Fennec
                      </button>
                      <span className="text-[11px] text-cream-500/50">/</span>
                      <span className="text-[12px] text-teal-400">
                        {project.name}
                      </span>
                    </>
                  )}
                  {(!project || view !== "project-cockpit") && (
                    <h1 className="text-[13px] font-semibold text-cream-200">
                      {VIEW_TITLES[view]}
                    </h1>
                  )}
                </div>

                <div className="flex items-center gap-2">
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
                {view === "mission-control" && <MissionControlView onProjectSelect={handleProjectSelect} />}
                {view === "projects" && <ProjectsView onProjectSelect={handleProjectSelect} />}
                {view === "project-cockpit" && <ProjectCockpitView />}
                {view === "settings" && <SettingsView />}
              </div>
            </main>
          </div>

          <StatusBar connected={connected} />
        </div>

        <PanelOverlays />
      </PanelProvider>
    </ProjectContext.Provider>
  );
}
