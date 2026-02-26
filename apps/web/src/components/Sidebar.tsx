import { useState } from "react";
import type { View, Project } from "../lib/types.js";
import { useProject } from "../hooks/useProject.js";
import { usePanelState } from "../hooks/usePanelState.js";

/* ─── Nav config ────────────────────────────────────────── */

interface NavItem {
  id: string;
  label: string;
  icon: string;
  isPanel?: boolean;
}

const GLOBAL_NAV: NavItem[] = [
  { id: "mission-control", label: "Mission Control", icon: "command" },
  { id: "projects", label: "Projects", icon: "folder" },
  { id: "settings", label: "Settings", icon: "gear" },
];

const PROJECT_NAV: NavItem[] = [
  { id: "project-cockpit", label: "Cockpit", icon: "command" },
  { id: "ideas-panel", label: "Ideas", icon: "lightbulb", isPanel: true },
  { id: "settings", label: "Settings", icon: "gear" },
];

/* ─── Icons ─────────────────────────────────────────────── */

function NavIcon({ icon, size = 18 }: { icon: string; size?: number }) {
  const s = `${size}`;
  switch (icon) {
    case "command":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83" />
        </svg>
      );
    case "folder":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "lightbulb":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
        </svg>
      );
    case "gear":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    case "back":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
      );
    default:
      return null;
  }
}

/* ─── Sidebar ───────────────────────────────────────────── */

interface SidebarProps {
  activeView: View;
  onNavigate: (view: View) => void;
  projects?: Project[];
}

export function Sidebar({ activeView, onNavigate, projects }: SidebarProps) {
  const [expanded, setExpanded] = useState(false);
  const { project, setProject } = useProject();
  const { openPanel } = usePanelState();

  const navItems = project ? PROJECT_NAV : GLOBAL_NAV;

  function handleNavClick(item: NavItem) {
    if (item.isPanel) {
      if (item.id === "ideas-panel" && project) {
        openPanel({ type: "idea-wizard", projectId: project.id });
      }
      return;
    }
    onNavigate(item.id as View);
  }

  return (
    <aside
      className={`flex flex-col border-r border-charcoal-50/20 bg-charcoal-500 transition-all duration-200 ease-out ${
        expanded ? "w-52" : "w-[60px]"
      }`}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      {/* Logo */}
      <div className="flex h-14 items-center gap-3 px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-fennec-red-500 shadow-lg shadow-fennec-red-500/25">
          <span className="text-xs font-bold text-white">F</span>
        </div>
        <span
          className={`text-sm font-semibold tracking-wide text-cream-100 transition-opacity duration-200 ${
            expanded ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          fennec
        </span>
      </div>

      {/* Project context indicator */}
      {project && (
        <div className="mx-2 mb-1">
          <button
            onClick={() => {
              setProject(null);
              onNavigate("mission-control");
            }}
            className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-charcoal-300`}
          >
            <span className="flex-shrink-0 text-cream-500">
              <NavIcon icon="back" size={14} />
            </span>
            <span
              className={`text-[11px] font-medium text-teal-400 truncate transition-opacity duration-200 ${
                expanded ? "opacity-100" : "opacity-0 w-0 overflow-hidden"
              }`}
            >
              {project.name}
            </span>
          </button>
        </div>
      )}

      {/* Project quick-switcher (when not in a project, expanded, and projects available) */}
      {!project && expanded && projects && projects.length > 0 && (
        <div className="mx-2 mb-2">
          <select
            onChange={(e) => {
              const p = projects.find((pr) => pr.id === e.target.value);
              if (p) {
                setProject(p);
                onNavigate("project-cockpit");
              }
            }}
            value=""
            className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-2 py-1.5 text-[11px] text-cream-400 outline-none hover:border-charcoal-50/50 transition-colors"
          >
            <option value="" disabled>Jump to project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Nav items */}
      <nav className="flex-1 space-y-0.5 px-2 py-3">
        {navItems.map((item) => {
          const isActive = !item.isPanel && activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item)}
              title={!expanded ? item.label : undefined}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-all duration-150 ${
                isActive
                  ? "bg-charcoal-200 text-cream-100 shadow-sm shadow-black/20"
                  : "text-cream-400 hover:bg-charcoal-300 hover:text-cream-200"
              }`}
            >
              <span className={`flex-shrink-0 transition-colors ${isActive ? "text-fennec-red-400" : "text-cream-500 group-hover:text-cream-300"}`}>
                <NavIcon icon={item.icon} />
              </span>
              <span
                className={`text-[13px] font-medium whitespace-nowrap transition-opacity duration-200 ${
                  expanded ? "opacity-100" : "opacity-0 w-0 overflow-hidden"
                }`}
              >
                {item.label}
              </span>
              {isActive && (
                <span className={`ml-auto h-1.5 w-1.5 rounded-full bg-fennec-red-400 flex-shrink-0 transition-opacity duration-200 ${expanded ? "opacity-100" : "opacity-0"}`} />
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom section */}
      <div className="border-t border-charcoal-50/15 px-3 py-3">
        <div className="flex items-center gap-3">
          <div className="h-7 w-7 flex-shrink-0 rounded-full bg-teal-500/20 flex items-center justify-center">
            <span className="text-[10px] font-bold text-teal-400">K</span>
          </div>
          <span
            className={`text-xs text-cream-500 whitespace-nowrap transition-opacity duration-200 ${
              expanded ? "opacity-100" : "opacity-0"
            }`}
          >
            v0.1.0
          </span>
        </div>
      </div>
    </aside>
  );
}
