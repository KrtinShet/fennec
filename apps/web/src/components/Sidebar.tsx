"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useProjects } from "@/hooks/use-queries";
import { useTheme } from "@/hooks/use-theme";
import { useAuth } from "@/hooks/use-auth";
import { NotificationCenter } from "./notification-center";

/* ─── Nav config ────────────────────────────────────────── */

interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: string;
}

const GLOBAL_NAV: NavItem[] = [
  { id: "dashboard", label: "Mission Control", href: "/", icon: "command" },
  { id: "projects", label: "Projects", href: "/projects", icon: "folder" },
  { id: "chat", label: "Chat", href: "/chat", icon: "chat" },
  { id: "terminal", label: "Terminal", href: "/terminal", icon: "terminal" },
  { id: "costs", label: "Costs", href: "/costs", icon: "dollar" },
  { id: "observability", label: "Observability", href: "/observability", icon: "chart" },
  { id: "settings", label: "Settings", href: "/settings", icon: "gear" },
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
    case "chat":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "dollar":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      );
    case "gear":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    case "terminal":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
    case "chart":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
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

const ROLE_COLORS: Record<string, string> = {
  owner: "bg-fennec-red-500/20 text-fennec-red-400",
  admin: "bg-violet-500/20 text-violet-400",
  developer: "bg-teal-500/20 text-teal-400",
  viewer: "bg-text-secondary/10 text-text-secondary",
};

export function Sidebar() {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { data: projects } = useProjects();
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();

  const expanded = pinned || hovered;
  const isProjectRoute = pathname.startsWith("/projects/");
  const projectList = projects ?? [];

  // Extract project ID from pathname when in project context
  const projectIdFromPath = isProjectRoute ? (pathname.split("/")[2] ?? null) : null;

  function isActive(item: NavItem): boolean {
    const href = item.id === "chat" && projectIdFromPath
      ? `/projects/${projectIdFromPath}/chat`
      : item.href;
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <aside
      className={`relative flex flex-col border-r border-charcoal-50/20 bg-charcoal-500 transition-all duration-200 ease-out ${
        expanded ? "w-52" : "w-[60px]"
      }`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Logo + Notifications */}
      <div className="flex h-14 items-center gap-3 px-4">
        <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-fennec-red-500 shadow-lg shadow-fennec-red-500/25">
          <span className="text-xs font-bold text-white">F</span>
        </div>
        <span
          className={`text-sm font-semibold tracking-wide text-cream-100 transition-opacity duration-200 ${
            expanded ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          fennec
        </span>
        <div className={`ml-auto flex items-center gap-1 transition-opacity duration-200 ${expanded ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
          <NotificationCenter />
          {/* Pin toggle */}
          <button
            onClick={() => setPinned((p) => !p)}
            title={pinned ? "Unpin sidebar" : "Pin sidebar open"}
            className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
              pinned ? "text-teal-400 hover:text-teal-300" : "text-cream-500/50 hover:text-cream-300"
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill={pinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="17" x2="12" y2="22" />
              <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Project context back button */}
      {isProjectRoute && (
        <div className="mx-2 mb-1">
          <Link
            href="/projects"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-charcoal-300"
          >
            <span className="flex-shrink-0 text-cream-500">
              <NavIcon icon="back" size={14} />
            </span>
            <span
              className={`text-[11px] font-medium text-teal-400 truncate transition-opacity duration-200 ${
                expanded ? "opacity-100" : "opacity-0 w-0 overflow-hidden"
              }`}
            >
              Back
            </span>
          </Link>
        </div>
      )}

      {/* Recent projects */}
      {!isProjectRoute && expanded && projectList.length > 0 && (
        <div className="mx-2 mb-2">
          <p className="px-3 pb-1 text-[10px] font-medium uppercase tracking-widest text-cream-500/40">
            Projects
          </p>
          <div className="space-y-0.5">
            {projectList.slice(0, 5).map((p) => (
              <button
                key={p.id}
                onClick={() => router.push(`/projects/${p.id}`)}
                className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-[11px] text-cream-400 transition-colors hover:bg-charcoal-300 hover:text-cream-200 truncate"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500/40" />
                <span className="truncate">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Nav items */}
      <nav className="flex-1 space-y-0.5 px-2 py-3">
        {GLOBAL_NAV.map((item) => {
          const effectiveHref = item.id === "chat" && projectIdFromPath
            ? `/projects/${projectIdFromPath}/chat`
            : item.href;
          const active = isActive(item);
          return (
            <Link
              key={item.id}
              href={effectiveHref}
              title={!expanded ? item.label : undefined}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-all duration-150 ${
                active
                  ? "bg-charcoal-200 text-cream-100 shadow-sm shadow-black/20"
                  : "text-cream-400 hover:bg-charcoal-300 hover:text-cream-200"
              }`}
            >
              <span className={`flex-shrink-0 transition-colors ${active ? "text-fennec-red-400" : "text-cream-500 group-hover:text-cream-300"}`}>
                <NavIcon icon={item.icon} />
              </span>
              <span
                className={`text-[13px] font-medium whitespace-nowrap transition-opacity duration-200 ${
                  expanded ? "opacity-100" : "opacity-0 w-0 overflow-hidden"
                }`}
              >
                {item.label}
              </span>
              {active && (
                <span className={`ml-auto h-1.5 w-1.5 rounded-full bg-fennec-red-400 flex-shrink-0 transition-opacity duration-200 ${expanded ? "opacity-100" : "opacity-0"}`} />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom section */}
      <div className="border-t border-charcoal-50/15 px-3 py-3 space-y-2">
        {/* Theme toggle */}
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-cream-400 transition-colors hover:bg-charcoal-300 hover:text-cream-200"
        >
          <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center">
            {theme === "dark" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
            )}
          </span>
          <span
            className={`text-[13px] font-medium whitespace-nowrap transition-opacity duration-200 ${
              expanded ? "opacity-100" : "opacity-0 w-0 overflow-hidden"
            }`}
          >
            {theme === "dark" ? "Light" : "Dark"}
          </span>
        </button>

        {/* User info */}
        <div className="flex items-center gap-3">
          <div className="h-7 w-7 flex-shrink-0 rounded-full bg-teal-500/20 flex items-center justify-center">
            <span className="text-[10px] font-bold text-teal-400">
              {user?.name?.charAt(0)?.toUpperCase() ?? "?"}
            </span>
          </div>
          <div
            className={`min-w-0 flex-1 transition-opacity duration-200 ${
              expanded ? "opacity-100" : "opacity-0 w-0 overflow-hidden"
            }`}
          >
            {user ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-cream-300 truncate">{user.name}</span>
                <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${ROLE_COLORS[user.role] ?? ROLE_COLORS["viewer"]}`}>
                  {user.role}
                </span>
              </div>
            ) : (
              <span className="text-xs text-cream-500">v0.1.0</span>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
