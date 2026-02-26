import { useState } from "react";
import { useTasks, useAgents } from "../../hooks/useDaemon.js";
import { useWorkflowStatus } from "../../hooks/useWorkflowStatus.js";
import { api } from "../../lib/api.js";
import { relativeTime } from "../../lib/format.js";
import { SlidePanel, Badge, Button, StatusDot, ProgressBar } from "../ui/index.js";
import { usePanelState } from "../../hooks/usePanelState.js";

/* ─── Props ──────────────────────────────────────────────── */

interface TaskDetailPanelProps {
  taskId: string;
  onClose: () => void;
}

/* ─── Status badge variant mapping ───────────────────────── */

const STATUS_BADGE: Record<string, "default" | "teal" | "red" | "muted"> = {
  open: "muted",
  assigned: "default",
  in_progress: "teal",
  review: "default",
  done: "teal",
  closed: "muted",
};

const PRIORITY_BADGE: Record<string, "default" | "red" | "muted"> = {
  high: "red",
  medium: "default",
  low: "muted",
};

/* ─── TaskDetailPanel ────────────────────────────────────── */

export function TaskDetailPanel({ taskId, onClose }: TaskDetailPanelProps) {
  const { tasks, refetch } = useTasks();
  const { agents } = useAgents();
  const task = tasks?.find((t) => t.id === taskId) ?? null;
  const agent = agents?.find((a) => a.taskId === taskId) ?? null;
  const { workflow } = useWorkflowStatus(taskId);
  const { openPanel } = usePanelState();

  const [executing, setExecuting] = useState(false);
  const [closing, setClosing] = useState(false);

  if (!task) {
    return (
      <SlidePanel open={true} onClose={onClose} title="Task Not Found" width="w-[480px]">
        <div className="flex items-center justify-center py-20">
          <p className="text-xs text-cream-500/40">Task not found</p>
        </div>
      </SlidePanel>
    );
  }

  async function handleExecute() {
    if (executing) return;
    setExecuting(true);
    try {
      await api.tasks.execute(taskId);
      void refetch();
    } catch {
      // ignore
    } finally {
      setExecuting(false);
    }
  }

  async function handleClose() {
    if (closing) return;
    setClosing(true);
    try {
      await api.tasks.update(taskId, { status: "done" });
      void refetch();
    } catch {
      // ignore
    } finally {
      setClosing(false);
    }
  }

  function handleViewAgent() {
    if (agent) {
      openPanel({ type: "agent-theater", sessionId: agent.sessionId });
    }
  }

  const currentStep = workflow?.currentStep;
  const stepCount = workflow?.steps?.length ?? 0;
  const completedSteps = workflow?.steps?.filter((s) => s.status === "completed").length ?? 0;

  return (
    <SlidePanel open={true} onClose={onClose} width="w-[480px]">
      {/* Header */}
      <div className="border-b border-charcoal-50/20 px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant={STATUS_BADGE[task.status] ?? "default"}>
              {task.status.replace("_", " ")}
            </Badge>
            <Badge variant={PRIORITY_BADGE[task.priority] ?? "default"}>
              {task.priority}
            </Badge>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-cream-500 hover:text-cream-200 hover:bg-charcoal-50/30 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <h2 className="mt-3 text-base font-semibold text-cream-100 leading-snug">
          {task.title}
        </h2>
        <div className="mt-2 flex items-center gap-3 text-[11px] text-cream-500">
          <span className="font-mono">{task.id.slice(0, 8)}</span>
          <span>{task.workflowType} workflow</span>
          <span>{relativeTime(task.createdAt)}</span>
        </div>
      </div>

      {/* Content */}
      <div className="space-y-5 px-5 py-5">
        {/* Description */}
        {task.description && (
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-cream-500 mb-1.5">
              Description
            </p>
            <p className="text-xs leading-relaxed text-cream-300/80 whitespace-pre-line">
              {task.description}
            </p>
          </div>
        )}

        {/* Acceptance Criteria */}
        {task.acceptanceCriteria && (
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-cream-500 mb-1.5">
              Acceptance Criteria
            </p>
            <p className="text-xs leading-relaxed text-cream-300/80 whitespace-pre-line">
              {task.acceptanceCriteria}
            </p>
          </div>
        )}

        {/* Metadata grid */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-cream-500">Assigned</p>
            <p className="mt-0.5 text-xs text-cream-300">{task.assignedTo ?? "Unassigned"}</p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-cream-500">Workflow</p>
            <p className="mt-0.5 text-xs text-cream-300">{task.workflowType}</p>
          </div>
        </div>

        {/* Workflow progress */}
        {workflow && stepCount > 0 && (
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-cream-500 mb-1.5">
              Workflow Progress
            </p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-cream-400">
                <span className="font-mono tabular-nums">{completedSteps}/{stepCount}</span>
                {currentStep && <span className="text-cream-500">Current: {currentStep}</span>}
              </div>
              <ProgressBar value={stepCount > 0 ? (completedSteps / stepCount) * 100 : 0} />
            </div>
          </div>
        )}

        {/* Active agent mini-status */}
        {agent && (
          <div className="rounded-lg border border-teal-500/20 bg-teal-900/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <StatusDot status="active" pulse />
              <span className="text-xs text-teal-300">Agent active</span>
              <span className="font-mono text-[10px] text-teal-400/60">
                {agent.sessionId.slice(0, 8)}
              </span>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-2 border-t border-charcoal-50/15">
          {task.status === "open" && (
            <Button variant="primary" size="sm" onClick={() => void handleExecute()} disabled={executing}>
              {executing ? "Starting..." : "Execute Task"}
            </Button>
          )}
          {task.status === "in_progress" && agent && (
            <Button variant="secondary" size="sm" onClick={handleViewAgent}>
              View Agent
            </Button>
          )}
          {task.status !== "done" && task.status !== "closed" && (
            <Button variant="ghost" size="sm" onClick={() => void handleClose()} disabled={closing}>
              {closing ? "..." : "Close Task"}
            </Button>
          )}
        </div>
      </div>
    </SlidePanel>
  );
}
