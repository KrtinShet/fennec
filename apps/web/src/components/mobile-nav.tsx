"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Gauge,
  MessageSquare,
  LayoutGrid,
  CalendarRange,
  Settings,
  Plus,
  X,
  MessagesSquare,
  ListPlus,
  Timer,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", icon: Gauge, label: "Home" },
  { href: "/chat", icon: MessageSquare, label: "Chat" },
  { href: "/tasks", icon: LayoutGrid, label: "Tasks" },
  { href: "/sprints", icon: CalendarRange, label: "Sprints" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

const FAB_ACTIONS = [
  { href: "/chat", icon: MessagesSquare, label: "New Chat" },
  { href: "/tasks?new=true", icon: ListPlus, label: "New Task" },
  { href: "/sprints/new", icon: Timer, label: "New Sprint" },
];

export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [fabOpen, setFabOpen] = useState(false);
  const fabRef = useRef<HTMLDivElement>(null);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  // Close FAB when clicking outside
  useEffect(() => {
    if (!fabOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (fabRef.current && !fabRef.current.contains(e.target as Node)) {
        setFabOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [fabOpen]);

  // Close FAB on route change
  /* eslint-disable react-hooks/set-state-in-effect -- resetting UI on route change */
  useEffect(() => {
    setFabOpen(false);
  }, [pathname]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <>
      {/* FAB overlay */}
      {fabOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] md:hidden" />
      )}

      {/* FAB */}
      <div ref={fabRef} className="fixed bottom-20 right-4 z-50 md:hidden">
        {/* FAB menu */}
        <div
          className={cn(
            "absolute bottom-14 right-0 flex flex-col gap-2 transition-all duration-200",
            fabOpen
              ? "scale-100 opacity-100"
              : "pointer-events-none scale-0 opacity-0",
          )}
          style={{ transformOrigin: "bottom right" }}
        >
          {FAB_ACTIONS.map((action) => (
            <button
              key={action.href}
              onClick={() => {
                setFabOpen(false);
                router.push(action.href);
              }}
              className="flex items-center gap-2.5 whitespace-nowrap rounded-lg bg-card px-3.5 py-2.5 text-xs font-medium text-foreground shadow-lg ring-1 ring-border/50 transition-colors active:scale-95 active:bg-accent"
            >
              <action.icon className="h-4 w-4 text-primary" />
              {action.label}
            </button>
          ))}
        </div>

        {/* FAB button */}
        <button
          onClick={() => setFabOpen((v) => !v)}
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-full bg-primary shadow-lg shadow-primary/25 transition-all duration-200 active:scale-95",
            fabOpen && "rotate-45 bg-muted shadow-none",
          )}
        >
          {fabOpen ? (
            <X className="h-5 w-5 text-foreground" />
          ) : (
            <Plus className="h-5 w-5 text-primary-foreground" />
          )}
        </button>
      </div>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center border-t border-border/50 bg-background/95 backdrop-blur-sm md:hidden">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] transition-all min-h-[44px] active:scale-95",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              {active && (
                <span
                  className="absolute top-0.5 h-[2px] w-4 rounded-full bg-primary"
                  aria-hidden="true"
                />
              )}
              <item.icon className={cn("h-4 w-4", active && "text-primary")} />
              <span className={cn("font-medium", active && "text-primary")}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
