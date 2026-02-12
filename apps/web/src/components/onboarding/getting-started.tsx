"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Circle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// ─── Types ───────────────────────────────────────────────────────────────────

interface ChecklistItem {
  id: string;
  label: string;
  checkFn: () => boolean;
}

// ─── Storage key ─────────────────────────────────────────────────────────────

const DISMISSED_KEY = "fennec:getting-started-dismissed";

// ─── Checklist definitions ───────────────────────────────────────────────────

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "workspace",
    label: "Create your first workspace",
    checkFn: () => {
      if (typeof window === "undefined") return false;
      return localStorage.getItem("fennec:has-workspace") === "true";
    },
  },
  {
    id: "thread",
    label: "Start a conversation thread",
    checkFn: () => {
      if (typeof window === "undefined") return false;
      return localStorage.getItem("fennec:has-thread") === "true";
    },
  },
  {
    id: "task",
    label: "Create your first task",
    checkFn: () => {
      if (typeof window === "undefined") return false;
      return localStorage.getItem("fennec:has-task") === "true";
    },
  },
  {
    id: "repo",
    label: "Link a project repository",
    checkFn: () => {
      if (typeof window === "undefined") return false;
      return localStorage.getItem("fennec:has-repo") === "true";
    },
  },
  {
    id: "sprint",
    label: "Run your first sprint",
    checkFn: () => {
      if (typeof window === "undefined") return false;
      return localStorage.getItem("fennec:has-sprint") === "true";
    },
  },
];

// ─── Component ───────────────────────────────────────────────────────────────

export function GettingStarted() {
  const [dismissed, setDismissed] = useState(true); // default hidden to avoid flash
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

  // Check dismissed state and completed items on mount
  /* eslint-disable react-hooks/set-state-in-effect -- loading persisted state on mount */
  useEffect(() => {
    const isDismissed = localStorage.getItem(DISMISSED_KEY) === "true";
    setDismissed(isDismissed);

    const completed = new Set<string>();
    for (const item of CHECKLIST_ITEMS) {
      if (item.checkFn()) {
        completed.add(item.id);
      }
    }
    setCompletedIds(completed);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleDismiss = useCallback(() => {
    localStorage.setItem(DISMISSED_KEY, "true");
    setDismissed(true);
  }, []);

  if (dismissed) return null;

  const completedCount = completedIds.size;
  const totalCount = CHECKLIST_ITEMS.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  return (
    <Card className="animate-slide-up">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--fennec-orange)]/10">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--fennec-orange)]" />
            </div>
            <CardTitle className="text-sm font-semibold tracking-tight">
              Getting Started
            </CardTitle>
            <span className="text-[11px] text-muted-foreground font-medium">
              {completedCount}/{totalCount}
            </span>
          </div>
          <button
            onClick={handleDismiss}
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/50 hover:text-muted-foreground hover:bg-muted/50 transition-colors"
            aria-label="Dismiss getting started checklist"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[var(--fennec-orange)] transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Checklist */}
        <div className="space-y-1">
          {CHECKLIST_ITEMS.map((item) => {
            const isComplete = completedIds.has(item.id);
            return (
              <div
                key={item.id}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors",
                  isComplete ? "opacity-60" : "hover:bg-muted/30",
                )}
              >
                {isComplete ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--fennec-green)]" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground/40" />
                )}
                <span
                  className={cn(
                    "text-xs",
                    isComplete
                      ? "text-muted-foreground line-through"
                      : "text-foreground/90",
                  )}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
