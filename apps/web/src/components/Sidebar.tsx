import { useState } from "react";

const NAV_ITEMS = [
  { id: "dashboard" as const, label: "Command Center", icon: "command" },
  { id: "projects" as const, label: "Projects", icon: "folder" },
  { id: "pipeline" as const, label: "Pipeline", icon: "pipeline" },
  { id: "agents" as const, label: "Agents", icon: "cpu" },
  { id: "activity" as const, label: "Activity", icon: "activity" },
  { id: "diagrams" as const, label: "Diagrams", icon: "diagram" },
  { id: "costs" as const, label: "Costs", icon: "dollar" },
  { id: "settings" as const, label: "Settings", icon: "gear" },
] as const;

export type View = (typeof NAV_ITEMS)[number]["id"];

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
    case "pipeline":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="6" height="5" rx="1" />
          <rect x="16" y="3" width="6" height="5" rx="1" />
          <rect x="9" y="16" width="6" height="5" rx="1" />
          <path d="M5 8v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
          <path d="M12 13v3" />
        </svg>
      );
    case "cpu":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" rx="1" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
      );
    case "activity":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      );
    case "diagram":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
          <path d="M3 12v5h16a2 2 0 0 1 0 4H3v-4" />
        </svg>
      );
    case "dollar":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      );
    case "gear":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    default:
      return null;
  }
}

interface SidebarProps {
  activeView: View;
  onNavigate: (view: View) => void;
}

export function Sidebar({ activeView, onNavigate }: SidebarProps) {
  const [expanded, setExpanded] = useState(false);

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

      {/* Nav items */}
      <nav className="flex-1 space-y-0.5 px-2 py-3">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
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
