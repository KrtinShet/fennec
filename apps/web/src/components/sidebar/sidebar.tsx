"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  PanelLeftClose,
  Settings,
  CalendarRange,
  Gauge,
  LayoutGrid,
  FolderKanban,
  DollarSign,
  SquarePen,
  Search,
  Workflow,
  MessageSquare,
} from "lucide-react";
import { WorkspaceSelector } from "./workspace-selector";
import { ProjectSelector } from "./project-selector";
import { ThreadList } from "./thread-list";
import { useWorkspace } from "@/contexts/workspace-context";
import { useSidebar } from "@/contexts/sidebar-context";
import { FennecLogo } from "@/components/fennec-logo";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Flat nav items - no group headers
const NAV_ITEMS = [
  { href: "/", icon: Gauge, label: "Dashboard" },
  { href: "/chat", icon: MessageSquare, label: "Chat" },
  { href: "/tasks", icon: LayoutGrid, label: "Tasks" },
  { href: "/sprints", icon: CalendarRange, label: "Sprints" },
  { href: "/repos", icon: FolderKanban, label: "Repos" },
  { href: "/flows", icon: Workflow, label: "Flows" },
  { href: "/costs", icon: DollarSign, label: "Costs" },
];

const SETTINGS_ITEM = { href: "/settings", icon: Settings, label: "Settings" };

// ─── Helpers ──────────────────────────────────────────────────────────────

function hexToOklchTint(hex: string, alpha: number): string {
  return `color-mix(in oklch, ${hex} ${Math.round(alpha * 100)}%, transparent)`;
}

function getAccentFromWorkspace(
  ws: Record<string, unknown> | null,
): string | null {
  if (!ws) return null;
  return (ws.accent ?? ws.accentColor ?? null) as string | null;
}

// ─── Command Bar Hint ─────────────────────────────────────────────────────

function CommandBarHint() {
  return (
    <button
      className="flex h-[30px] w-full items-center gap-2 rounded-md border border-sidebar-border/50 bg-sidebar-accent/20 px-2.5 text-[12px] text-muted-foreground transition-colors hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
      onClick={() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "k", metaKey: true }),
        );
      }}
    >
      <Search className="h-3.5 w-3.5 shrink-0 opacity-50" />
      <span className="flex-1 text-left opacity-40">Search...</span>
      <kbd className="ml-auto hidden rounded bg-sidebar-accent/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground/60 sm:inline-block">
        ⌘K
      </kbd>
    </button>
  );
}

// ─── Nav Item ─────────────────────────────────────────────────────────────

function NavItem({
  href,
  icon: Icon,
  label,
  isActive,
  collapsed,
  accent,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  isActive: boolean;
  collapsed: boolean;
  accent: string | null;
}) {
  const content = (
    <Link href={href}>
      <div
        className={cn(
          "group relative flex items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150",
          "h-8",
          collapsed && "justify-center px-0",
          isActive
            ? "bg-primary/10 text-primary"
            : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
        )}
        style={
          isActive && accent
            ? { backgroundColor: hexToOklchTint(accent, 0.1) }
            : undefined
        }
      >
        {/* Left border accent for active item */}
        {isActive && (
          <span
            className={cn(
              "absolute left-0 top-1/2 h-3.5 w-[2px] -translate-y-1/2 rounded-r-full transition-all duration-200",
              !accent && "bg-primary",
            )}
            style={accent ? { backgroundColor: accent } : undefined}
            aria-hidden="true"
          />
        )}
        <span
          className={cn("shrink-0", isActive && !accent && "text-primary")}
          style={isActive && accent ? { color: accent } : undefined}
        >
          <Icon className="h-4 w-4" />
        </span>
        {!collapsed && <span>{label}</span>}
      </div>
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="right" className="text-xs">
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}

// ─── Sidebar ──────────────────────────────────────────────────────────────

export function Sidebar() {
  const { collapsed, toggle } = useSidebar();
  const pathname = usePathname();
  const router = useRouter();
  const { currentWorkspace } = useWorkspace();

  const accent = useMemo(
    () => getAccentFromWorkspace(currentWorkspace),
    [currentWorkspace],
  );

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <TooltipProvider>
      <aside
        className={cn(
          "group/sidebar relative hidden h-full shrink-0 flex-col border-r border-sidebar-border/50 bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out md:flex",
          collapsed ? "w-[52px]" : "w-[248px]",
        )}
      >
        {/* Accent tint overlay on top region */}
        {accent && !collapsed && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-28 transition-opacity duration-500"
            style={{
              background: `linear-gradient(to bottom, ${hexToOklchTint(accent, 0.06)}, transparent)`,
            }}
          />
        )}

        {/* ── Header: Logo + Toggle + New Chat ── */}
        <div className="relative z-10 flex h-11 items-center gap-1 px-2">
          {collapsed ? (
            <button
              onClick={toggle}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
              title="Expand sidebar"
            >
              <FennecLogo className="h-5 w-5 text-[#FF6B2B]" />
            </button>
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                <FennecLogo className="h-5 w-5 text-[#FF6B2B]" />
                <span className="text-sm font-semibold tracking-tight">
                  Fennec
                </span>
              </div>
              <div className="ml-auto flex items-center gap-0.5">
                <button
                  onClick={() => router.push("/chat")}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  title="New chat"
                >
                  <SquarePen className="h-4 w-4" />
                </button>
                <button
                  onClick={toggle}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  title="Collapse sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* ── Workspace Selector ── */}
        <div className="relative z-10">
          {collapsed ? (
            <div className="flex justify-center px-1 py-0.5">
              <WorkspaceSelector collapsed={collapsed} />
            </div>
          ) : (
            <div className="px-2 pb-0.5">
              <WorkspaceSelector collapsed={collapsed} />
            </div>
          )}
        </div>

        {/* ── Project Selector ── */}
        <div className="relative z-10">
          {collapsed ? (
            <div className="flex justify-center px-1 py-0.5">
              <ProjectSelector collapsed={collapsed} />
            </div>
          ) : (
            <div className="px-2 pb-1">
              <ProjectSelector collapsed={collapsed} />
            </div>
          )}
        </div>

        {/* ── Search ── */}
        {!collapsed && (
          <div className="relative z-10 px-2.5 pb-2">
            <CommandBarHint />
          </div>
        )}

        {/* ── Main Navigation (flat list) ── */}
        <nav className="relative z-10 space-y-0.5 px-2">
          {NAV_ITEMS.map((item) => (
            <NavItem
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={item.label}
              isActive={isNavActive(item.href)}
              collapsed={collapsed}
              accent={accent}
            />
          ))}
        </nav>

        {/* ── Threads (compact, scrollable) ── */}
        <div className="relative z-10 mt-3 flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-sidebar-border scrollbar-track-transparent">
            <ThreadList
              collapsed={collapsed}
              maxThreads={5}
              showHeader={!collapsed}
            />
          </div>
        </div>

        {/* ── Settings (bottom) ── */}
        <div className="relative z-10 border-t border-sidebar-border/30 px-2 py-1.5">
          <NavItem
            href={SETTINGS_ITEM.href}
            icon={SETTINGS_ITEM.icon}
            label={SETTINGS_ITEM.label}
            isActive={isNavActive(SETTINGS_ITEM.href)}
            collapsed={collapsed}
            accent={accent}
          />
        </div>

        {/* ── Footer ── */}
        {!collapsed && (
          <div className="relative z-10 border-t border-sidebar-border/30 px-3 py-2">
            <span className="text-[11px] text-muted-foreground/40">
              ⌘K to search
            </span>
          </div>
        )}
      </aside>
    </TooltipProvider>
  );
}
