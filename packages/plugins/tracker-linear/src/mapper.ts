import type { TrackerIssue, TrackerFilter } from "@fennec/core";
import type { LinearIssue } from "./types.js";

/**
 * Linear priority scale: 0 = No priority, 1 = Urgent, 2 = High, 3 = Medium, 4 = Low
 * Fennec priority strings: "urgent", "high", "medium", "low", "none"
 */

const PRIORITY_TO_LINEAR: Record<string, number> = {
  urgent: 1,
  high: 2,
  medium: 3,
  low: 4,
  none: 0,
};

const LINEAR_TO_PRIORITY: Record<number, string> = {
  0: "none",
  1: "urgent",
  2: "high",
  3: "medium",
  4: "low",
};

/**
 * Map a Fennec priority string to a Linear priority number.
 */
export function toLinearPriority(priority: string): number {
  return PRIORITY_TO_LINEAR[priority.toLowerCase()] ?? 0;
}

/**
 * Map a Linear priority number to a Fennec priority string.
 */
export function fromLinearPriority(priority: number): string {
  return LINEAR_TO_PRIORITY[priority] ?? "none";
}

/**
 * Map a Fennec task status to a Linear workflow state name.
 * These are common Linear workflow state names; actual names depend
 * on the team's configuration.
 */
const STATUS_TO_LINEAR_STATE: Record<string, string> = {
  backlog: "Backlog",
  todo: "Todo",
  "in-progress": "In Progress",
  in_progress: "In Progress",
  review: "In Review",
  done: "Done",
  cancelled: "Cancelled",
  blocked: "Blocked",
};

/**
 * Map a Linear workflow state name back to a Fennec status string.
 */
const LINEAR_STATE_TO_STATUS: Record<string, string> = {
  Triage: "backlog",
  Backlog: "backlog",
  Todo: "todo",
  "In Progress": "in-progress",
  "In Review": "review",
  Done: "done",
  Cancelled: "cancelled",
  Canceled: "cancelled",
};

/**
 * Map a Fennec status to the expected Linear state name.
 */
export function toLinearStateName(status: string): string {
  return STATUS_TO_LINEAR_STATE[status.toLowerCase()] ?? status;
}

/**
 * Map a Linear state name to a Fennec status.
 */
export function fromLinearStateName(stateName: string): string {
  return LINEAR_STATE_TO_STATUS[stateName] ?? stateName.toLowerCase();
}

/**
 * Convert a Linear issue into a Fennec TrackerIssue.
 */
export function toTrackerIssue(issue: LinearIssue): TrackerIssue {
  return {
    id: issue.id,
    title: issue.title,
    description: issue.description ?? "",
    status: fromLinearStateName(issue.state.name),
    priority: fromLinearPriority(issue.priority),
    labels: issue.labels.nodes.map((l) => l.name),
  };
}

/**
 * Build a Linear-compatible filter from a Fennec TrackerFilter.
 * Returns a search query string and optional state/priority constraints.
 */
export function toLinearSearchParams(filter: TrackerFilter): {
  query: string;
  stateFilter?: string;
  priorityFilter?: number;
} {
  const parts: string[] = [];

  if (filter.status) {
    const stateName = toLinearStateName(filter.status);
    parts.push(stateName);
  }

  if (filter.label) {
    parts.push(filter.label);
  }

  return {
    query: parts.length > 0 ? parts.join(" ") : "*",
    stateFilter: filter.status
      ? toLinearStateName(filter.status)
      : undefined,
    priorityFilter: filter.priority
      ? toLinearPriority(filter.priority)
      : undefined,
  };
}
