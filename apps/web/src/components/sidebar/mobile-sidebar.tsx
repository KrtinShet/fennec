"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Settings,
  Zap,
  CalendarRange,
  Gauge,
  LayoutGrid,
  FolderKanban,
  Workflow,
  DollarSign,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { WorkspaceSelector } from "./workspace-selector";
import { ThreadList } from "./thread-list";
import { FennecLogo } from "@/components/fennec-logo";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", icon: Gauge, label: "Dashboard" },
  { href: "/chat", icon: MessageSquare, label: "Chat" },
  { href: "/tasks", icon: LayoutGrid, label: "Tasks" },
  { href: "/sprints", icon: CalendarRange, label: "Sprints" },
  { href: "/repos", icon: FolderKanban, label: "Repos" },
  { href: "/flows", icon: Workflow, label: "Flows" },
  { href: "/activity", icon: Zap, label: "Activity" },
  { href: "/costs", icon: DollarSign, label: "Costs" },
];

const SETTINGS_ITEM = { href: "/settings", icon: Settings, label: "Settings" };

export function MobileSidebar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="h-10 w-10">
          <Menu className="h-5 w-5" />
          <span className="sr-only">Open menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="flex h-12 flex-row items-center justify-between border-b border-sidebar-border px-3">
          <SheetTitle className="flex items-center gap-1.5 text-base font-semibold tracking-tight">
            <FennecLogo className="h-5 w-5 text-[#FF6B2B]" />
            Fennec
          </SheetTitle>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </SheetHeader>

        <div className="flex h-[calc(100%-3rem)] flex-col">
          {/* Workspace selector */}
          <div className="px-2 py-1">
            <WorkspaceSelector collapsed={false} />
          </div>

          {/* Flat nav items */}
          <nav className="space-y-0.5 px-2 py-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                >
                  <div
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-md px-2.5 h-8 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-1/2 h-3.5 w-[2px] -translate-y-1/2 rounded-r-full bg-primary"
                        aria-hidden="true"
                      />
                    )}
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active && "text-primary",
                      )}
                    />
                    <span>{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Threads */}
          <div className="mt-1 flex min-h-0 flex-1 flex-col">
            <div className="mx-3 mb-1 border-t border-sidebar-border/30 pt-2">
              <span className="text-[11px] font-medium text-muted-foreground/50">
                Recent threads
              </span>
            </div>
            <div className="flex-1 overflow-y-auto">
              <ThreadList collapsed={false} maxThreads={5} />
            </div>
          </div>

          {/* Settings at bottom */}
          <div className="border-t border-sidebar-border/30 px-2 py-1.5">
            <Link href={SETTINGS_ITEM.href} onClick={() => setOpen(false)}>
              <div
                className={cn(
                  "relative flex items-center gap-2.5 rounded-md px-2.5 h-8 text-[13px] font-medium transition-colors",
                  isActive(SETTINGS_ITEM.href)
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                )}
              >
                {isActive(SETTINGS_ITEM.href) && (
                  <span
                    className="absolute left-0 top-1/2 h-3.5 w-[2px] -translate-y-1/2 rounded-r-full bg-primary"
                    aria-hidden="true"
                  />
                )}
                <SETTINGS_ITEM.icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive(SETTINGS_ITEM.href) && "text-primary",
                  )}
                />
                <span>{SETTINGS_ITEM.label}</span>
              </div>
            </Link>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
