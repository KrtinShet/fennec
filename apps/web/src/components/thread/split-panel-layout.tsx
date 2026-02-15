"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

// ─── Constants ────────────────────────────────────────────────────────────────

const STORAGE_KEY = "fennec:thread-panel-width";
const STORAGE_COLLAPSED_KEY = "fennec:thread-panel-collapsed";
const MIN_LEFT_WIDTH = 300;
const MIN_RIGHT_WIDTH = 200;
const DEFAULT_RIGHT_RATIO = 0.4;
const COLLAPSE_THRESHOLD = 60; // px from min to trigger collapse

// ─── Types ────────────────────────────────────────────────────────────────────

interface SplitPanelLayoutProps {
  leftPanel: ReactNode;
  rightPanel: ReactNode;
  defaultRightPanelWidth?: number; // ratio 0-1, default 0.4
  rightPanelCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  className?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function loadSavedRatio(): number | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v) {
      const n = parseFloat(v);
      if (n > 0 && n < 1) return n;
    }
  } catch {
    // SSR or storage unavailable
  }
  return null;
}

function loadSavedCollapsed(): boolean | null {
  try {
    const v = localStorage.getItem(STORAGE_COLLAPSED_KEY);
    if (v === "true") return true;
    if (v === "false") return false;
  } catch {
    // SSR or storage unavailable
  }
  return null;
}

function saveRatio(ratio: number) {
  try {
    localStorage.setItem(STORAGE_KEY, String(ratio));
  } catch {
    // ignore
  }
}

function saveCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(STORAGE_COLLAPSED_KEY, String(collapsed));
  } catch {
    // ignore
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export function SplitPanelLayout({
  leftPanel,
  rightPanel,
  defaultRightPanelWidth = DEFAULT_RIGHT_RATIO,
  rightPanelCollapsed: controlledCollapsed,
  onCollapsedChange,
  className,
}: SplitPanelLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [rightRatio, setRightRatio] = useState(
    () => loadSavedRatio() ?? defaultRightPanelWidth,
  );
  const [collapsed, setCollapsedInternal] = useState(
    () => loadSavedCollapsed() ?? true,
  );
  const [isDragging, setIsDragging] = useState(false);

  // Support controlled collapsed state
  const isCollapsed = controlledCollapsed ?? collapsed;

  const setCollapsed = useCallback(
    (next: boolean) => {
      setCollapsedInternal(next);
      saveCollapsed(next);
      onCollapsedChange?.(next);
    },
    [onCollapsedChange],
  );

  // Persist ratio on change
  useEffect(() => {
    if (!isDragging) {
      saveRatio(rightRatio);
    }
  }, [rightRatio, isDragging]);

  // ── Drag handler ──────────────────────────────────────────────────

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const container = containerRef.current;
      if (!container) return;

      setIsDragging(true);
      const containerRect = container.getBoundingClientRect();
      const containerWidth = containerRect.width;

      const onMouseMove = (moveEvent: MouseEvent) => {
        const x = moveEvent.clientX - containerRect.left;
        const leftWidth = x;
        const rightWidth = containerWidth - x;

        // Collapse if dragged past threshold near right edge
        if (rightWidth < MIN_RIGHT_WIDTH - COLLAPSE_THRESHOLD) {
          setCollapsed(true);
          return;
        }

        // Enforce min widths
        if (leftWidth < MIN_LEFT_WIDTH || rightWidth < MIN_RIGHT_WIDTH) return;

        const newRatio = rightWidth / containerWidth;
        setRightRatio(newRatio);

        // If was collapsed, expand
        if (isCollapsed) {
          setCollapsed(false);
        }
      };

      const onMouseUp = () => {
        setIsDragging(false);
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      };

      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    },
    [isCollapsed, setCollapsed],
  );

  // ── Compute widths ────────────────────────────────────────────────

  const rightWidthPercent = isCollapsed ? 0 : rightRatio * 100;
  const leftWidthPercent = isCollapsed ? 100 : (1 - rightRatio) * 100;

  return (
    <div
      ref={containerRef}
      className={cn("flex h-full w-full overflow-hidden", className)}
    >
      {/* ── Left panel ─────────────────────────────────────────────── */}
      <div
        className="flex flex-col overflow-hidden transition-[width] duration-200 ease-in-out"
        style={{
          width: `${leftWidthPercent}%`,
          minWidth: MIN_LEFT_WIDTH,
          transition: isDragging ? "none" : undefined,
        }}
      >
        {leftPanel}
      </div>

      {/* ── Drag handle ────────────────────────────────────────────── */}
      {!isCollapsed && (
        <div
          onMouseDown={handleMouseDown}
          className={cn(
            "relative flex items-center justify-center shrink-0 cursor-col-resize group",
            "w-1 hover:w-1.5 transition-all duration-150",
          )}
        >
          {/* Visual bar */}
          <div
            className={cn(
              "absolute inset-y-0 w-px bg-border/40 group-hover:bg-[#FF6B2B]/60 transition-colors duration-150",
              isDragging && "bg-[#FF6B2B] w-0.5",
            )}
          />
          {/* Larger hit area */}
          <div className="absolute inset-y-0 -left-1 -right-1" />
        </div>
      )}

      {/* ── Right panel ────────────────────────────────────────────── */}
      <div
        className={cn(
          "flex flex-col overflow-hidden border-l border-border/20 bg-background/50",
          "transition-[width,opacity] duration-200 ease-in-out",
          isCollapsed && "w-0 opacity-0 border-l-0",
        )}
        style={{
          width: isCollapsed ? 0 : `${rightWidthPercent}%`,
          minWidth: isCollapsed ? 0 : MIN_RIGHT_WIDTH,
          transition: isDragging ? "none" : undefined,
        }}
      >
        {!isCollapsed && rightPanel}
      </div>
    </div>
  );
}
