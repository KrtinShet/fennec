"use client";

import { useState, useRef, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  Task,
  TaskStatus,
  TASK_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  PRIORITY_COLORS,
} from "@/types/task";
import { apiClient } from "@/lib/client";
import { cn } from "@/lib/utils";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  DollarSign,
  FileText,
  GitBranch,
  Layers,
  Pencil,
  Tag,
  Target,
  Zap,
} from "lucide-react";

/** Format an ISO date string nicely. */
function formatDate(iso: string | null | undefined): string {
  if (!iso) return "--";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface TaskDetailSheetProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
}

export function TaskDetailSheet({
  task,
  open,
  onOpenChange,
  onStatusChange,
}: TaskDetailSheetProps) {
  const [resuming, setResuming] = useState(false);
  const [resumeMessage, setResumeMessage] = useState<string | null>(null);

  // Inline editable title
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Criteria checked state (local only)
  const [checkedCriteria, setCheckedCriteria] = useState<Set<number>>(
    new Set(),
  );

  // Reset local state when task changes
  useEffect(() => {
    setCheckedCriteria(new Set());
    setEditingTitle(false);
    setResumeMessage(null);
  }, [task?.id]);

  if (!task) return null;

  const handleResumeLocally = async () => {
    setResuming(true);
    setResumeMessage(null);
    try {
      const data = await apiClient<{ branch: string }>(
        `/api/tasks/${task.id}/resume-local`,
        {
          method: "POST",
        },
      );
      setResumeMessage(`Switched to branch ${data.branch}`);
    } catch {
      setResumeMessage("Error: Network request failed");
    } finally {
      setResuming(false);
    }
  };

  const startEditTitle = () => {
    setTitleDraft(task.title);
    setEditingTitle(true);
    setTimeout(() => titleInputRef.current?.focus(), 0);
  };

  const saveTitle = async () => {
    setEditingTitle(false);
    if (titleDraft.trim() && titleDraft.trim() !== task.title) {
      try {
        await apiClient(`/api/tasks/${task.id}`, {
          method: "PATCH",
          body: JSON.stringify({ title: titleDraft.trim() }),
        });
      } catch {
        // silently fail
      }
    }
  };

  const cancelEditTitle = () => {
    setEditingTitle(false);
    setTitleDraft(task.title);
  };

  const toggleCriteria = (index: number) => {
    setCheckedCriteria((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const shortId = task.id.slice(0, 6).toUpperCase();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          {/* Inline editable title */}
          {editingTitle ? (
            <input
              ref={titleInputRef}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveTitle();
                if (e.key === "Escape") cancelEditTitle();
              }}
              onBlur={saveTitle}
              className="text-lg font-semibold bg-transparent border-b border-primary outline-none w-full"
            />
          ) : (
            <SheetTitle
              className="flex items-center gap-2 cursor-pointer group"
              onClick={startEditTitle}
            >
              <span>{task.title}</span>
              <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-50 transition-opacity" />
            </SheetTitle>
          )}
          <SheetDescription className="flex items-center gap-2">
            <span className="font-mono text-xs">#{shortId}</span>
            <span className="text-muted-foreground/40">|</span>
            <span>Task details and status management</span>
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Status */}
          <section className="space-y-2">
            <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Zap className="h-3.5 w-3.5" />
              Status
            </label>
            <div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Badge
                      className={cn("mr-2", STATUS_COLORS[task.status])}
                      variant="outline"
                    >
                      {STATUS_LABELS[task.status]}
                    </Badge>
                    Change
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {TASK_STATUSES.filter((s) => s !== task.status).map((s) => (
                    <DropdownMenuItem
                      key={s}
                      onClick={() => onStatusChange(task.id, s)}
                    >
                      <Badge
                        className={cn("mr-2", STATUS_COLORS[s])}
                        variant="outline"
                      >
                        {STATUS_LABELS[s]}
                      </Badge>
                      Move to {STATUS_LABELS[s]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </section>

          {/* Priority */}
          <section className="space-y-2">
            <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Layers className="h-3.5 w-3.5" />
              Priority
            </label>
            <div>
              <Badge
                className={cn("rounded-full", PRIORITY_COLORS[task.priority])}
                variant="outline"
              >
                {task.priority}
              </Badge>
            </div>
          </section>

          {/* Description */}
          {task.description && (
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <FileText className="h-3.5 w-3.5" />
                Description
              </label>
              <p className="text-sm whitespace-pre-wrap leading-relaxed">
                {task.description}
              </p>
            </section>
          )}

          {/* Tags */}
          {task.tags.length > 0 && (
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <Tag className="h-3.5 w-3.5" />
                Tags
              </label>
              <div className="flex flex-wrap gap-1.5">
                {task.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="rounded-full">
                    {tag}
                  </Badge>
                ))}
              </div>
            </section>
          )}

          {/* Dependencies */}
          {task.deps.length > 0 && (
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <GitBranch className="h-3.5 w-3.5" />
                Dependencies
              </label>
              <ul className="text-sm list-disc list-inside space-y-1">
                {task.deps.map((dep) => (
                  <li key={dep} className="font-mono text-xs">
                    {dep}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Acceptance Criteria -- interactive checklist */}
          {task.criteria.length > 0 && (
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Acceptance Criteria
                <span className="text-[10px] ml-1 text-muted-foreground/60">
                  ({checkedCriteria.size}/{task.criteria.length})
                </span>
              </label>
              <ul className="space-y-1.5">
                {task.criteria.map((c, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCriteria(i)}
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0 rounded border border-border transition-colors",
                        checkedCriteria.has(i)
                          ? "bg-primary border-primary text-primary-foreground"
                          : "hover:border-primary/50",
                      )}
                    >
                      {checkedCriteria.has(i) && (
                        <svg
                          viewBox="0 0 16 16"
                          className="h-4 w-4 p-0.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                        >
                          <path d="M3 8l3 3 7-7" />
                        </svg>
                      )}
                    </button>
                    <span
                      className={cn(
                        "text-sm leading-snug",
                        checkedCriteria.has(i) &&
                          "line-through text-muted-foreground/60",
                      )}
                    >
                      {c}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Cost */}
          {task.cost_usd != null && task.cost_usd > 0 && (
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <DollarSign className="h-3.5 w-3.5" />
                Cost
              </label>
              <p className="text-sm font-mono">${task.cost_usd.toFixed(2)}</p>
            </section>
          )}

          {/* Dates */}
          {(task.created_at || task.completed_at) && (
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                Dates
              </label>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground/70 text-xs">
                    Created
                  </span>
                  <p className="text-xs">{formatDate(task.created_at)}</p>
                </div>
                {task.completed_at && (
                  <div>
                    <span className="text-muted-foreground/70 text-xs">
                      Completed
                    </span>
                    <p className="text-xs">{formatDate(task.completed_at)}</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Execution Target */}
          {task.execution_target && (
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <Target className="h-3.5 w-3.5" />
                Execution Target
              </label>
              <div>
                <Badge variant="outline" className="rounded-full">
                  {task.execution_target}
                </Badge>
              </div>
            </section>
          )}

          {/* Error message */}
          {task.error_message && (
            <section className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium text-destructive">
                <AlertCircle className="h-3.5 w-3.5" />
                Error
              </label>
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
                <p className="text-sm text-destructive whitespace-pre-wrap">
                  {task.error_message}
                </p>
              </div>
            </section>
          )}

          {/* Resume Locally */}
          {task.execution_target === "remote" && (
            <section className="space-y-2">
              <Button
                variant="outline"
                size="sm"
                disabled={resuming}
                onClick={handleResumeLocally}
              >
                {resuming ? "Resuming..." : "Resume Locally"}
              </Button>
              {resumeMessage && (
                <p
                  className={cn(
                    "text-sm",
                    resumeMessage.startsWith("Error")
                      ? "text-destructive"
                      : "text-green-600",
                  )}
                >
                  {resumeMessage}
                </p>
              )}
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
