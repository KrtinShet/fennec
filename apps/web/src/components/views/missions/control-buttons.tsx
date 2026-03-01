"use client";

import { useCallback } from "react";
import { Button } from "@/components/ui";

/* ─── Types ───────────────────────────────────────────── */

interface ControlButtonsProps {
  mission: {
    id: string;
    status: string;
  };
  onAction: (action: "start" | "pause" | "resume" | "cancel") => void;
  loading?: boolean;
  className?: string;
}

/* ─── ControlButtons ──────────────────────────────────── */

export function ControlButtons({ mission, onAction, loading = false, className = "" }: ControlButtonsProps) {
  const handleCancel = useCallback(() => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this mission? This will stop all running agents.",
    );
    if (confirmed) {
      onAction("cancel");
    }
  }, [onAction]);

  const { status } = mission;

  // completed / failed — no actions
  if (status === "completed" || status === "failed") {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <span className={`text-xs font-medium ${status === "completed" ? "text-teal-400" : "text-fennec-red-400"}`}>
          {status === "completed" ? "Mission completed" : "Mission failed"}
        </span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* approved → Start */}
      {status === "approved" && (
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() => onAction("start")}
        >
          {loading ? "Starting..." : "Start Mission"}
        </Button>
      )}

      {/* executing → Pause + Cancel */}
      {status === "executing" && (
        <>
          <Button
            variant="ghost"
            size="sm"
            disabled={loading}
            onClick={() => onAction("pause")}
          >
            {loading ? "..." : "Pause"}
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={loading}
            onClick={handleCancel}
          >
            Cancel
          </Button>
        </>
      )}

      {/* paused → Resume + Cancel */}
      {status === "paused" && (
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={loading}
            onClick={() => onAction("resume")}
          >
            {loading ? "..." : "Resume"}
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={loading}
            onClick={handleCancel}
          >
            Cancel
          </Button>
        </>
      )}

      {/* planning → no action buttons (waiting for approval) */}
      {status === "planning" && (
        <span className="text-xs text-text-muted/60">Planning in progress...</span>
      )}

      {/* validating → show status, no actions */}
      {status === "validating" && (
        <span className="text-xs text-purple-400">Validating...</span>
      )}
    </div>
  );
}
