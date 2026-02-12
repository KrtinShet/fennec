// ─── Mock Real-Time Event System ────────────────────────────────────────────
// Singleton EventEmitter that simulates live WebSocket-style events
// without a backend. Uses a simple pub/sub pattern.

import type { TaskStatus } from "@/types/task";
import type { ActivityType } from "@/types/activity";

// ─── Event Payloads ─────────────────────────────────────────────────────────

export interface TaskStatusChangeEvent {
  type: "task_status_change";
  taskId: string;
  from: TaskStatus;
  to: TaskStatus;
  timestamp: string;
}

export interface AgentOutputEvent {
  type: "agent_output";
  taskId: string;
  agentName: string;
  line: string;
  timestamp: string;
}

export interface CostUpdateEvent {
  type: "cost_update";
  workspaceId: string;
  amount: number;
  total: number;
  timestamp: string;
}

export interface ActivityEventPayload {
  type: "activity_event";
  activityType: ActivityType;
  title: string;
  description: string;
  timestamp: string;
}

export type MockEventType =
  | "task_status_change"
  | "agent_output"
  | "cost_update"
  | "activity_event";

export type MockEvent =
  | TaskStatusChangeEvent
  | AgentOutputEvent
  | CostUpdateEvent
  | ActivityEventPayload;

type Listener = (event: MockEvent) => void;

// ─── Sample data for random event generation ────────────────────────────────

const TASK_IDS = ["tsk_a001", "tsk_a002", "tsk_m001", "tsk_s001"];
const AGENT_NAMES = [
  "claude-opus-worker-1",
  "claude-sonnet-worker-2",
  "claude-opus-worker-3",
  "claude-sonnet-worker-4",
];

const AGENT_OUTPUT_LINES = [
  "Running tests... 3/12 passed",
  "Analyzing code structure...",
  "Writing implementation for handler...",
  "Formatting files with prettier...",
  "Compiling TypeScript... 0 errors",
  "Running lint checks...",
  "Generating types from schema...",
  "Applying database migration...",
  "Building production bundle...",
  "Running e2e tests... 7/7 passed",
  "Refactoring utility functions...",
  "Adding error handling...",
  "Updating test snapshots...",
  "Resolving merge conflicts...",
  "Checking for unused imports...",
];

const ACTIVITY_DESCRIPTIONS = [
  {
    activityType: "task_started" as ActivityType,
    description: 'Started "Implement webhook retry logic" on baarazify-app',
  },
  {
    activityType: "task_completed" as ActivityType,
    description: 'Completed "Add input validation" -- all criteria met',
  },
  {
    activityType: "task_failed" as ActivityType,
    description: 'Failed "Fix flaky test" -- timeout after 3 retries',
  },
  {
    activityType: "system_event" as ActivityType,
    description: "Auto-scaled workers: 2 -> 3 concurrent agents",
  },
  {
    activityType: "task_completed" as ActivityType,
    description: 'Completed "Update API docs" -- OpenAPI spec regenerated',
  },
  {
    activityType: "system_event" as ActivityType,
    description: "Daily cost report: $3.41 across 2 active agents",
  },
];

const STATUS_TRANSITIONS: [TaskStatus, TaskStatus][] = [
  ["pending", "running"],
  ["running", "done"],
  ["running", "failed"],
  ["queued", "running"],
  ["pending", "queued"],
];

const WORKSPACE_IDS = ["ws_a1b2c3d4", "ws_e5f6a7b8", "ws_c9d0e1f2"];

// ─── Helpers ────────────────────────────────────────────────────────────────

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInterval(minMs: number, maxMs: number): number {
  return minMs + Math.random() * (maxMs - minMs);
}

// ─── MockEventEmitter (singleton) ───────────────────────────────────────────

export interface MockEventEmitterConfig {
  minIntervalMs?: number;
  maxIntervalMs?: number;
}

const DEFAULT_CONFIG: Required<MockEventEmitterConfig> = {
  minIntervalMs: 3000,
  maxIntervalMs: 8000,
};

class MockEventEmitter {
  private listeners = new Map<MockEventType | "*", Set<Listener>>();
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private config: Required<MockEventEmitterConfig>;

  constructor(config?: MockEventEmitterConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  on(eventType: MockEventType | "*", listener: Listener): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)!.add(listener);
    return () => this.off(eventType, listener);
  }

  off(eventType: MockEventType | "*", listener: Listener): void {
    this.listeners.get(eventType)?.delete(listener);
  }

  private emit(event: MockEvent): void {
    // Notify type-specific listeners
    this.listeners.get(event.type)?.forEach((cb) => cb(event));
    // Notify wildcard listeners
    this.listeners.get("*")?.forEach((cb) => cb(event));
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.scheduleNext();
  }

  stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  configure(config: MockEventEmitterConfig): void {
    this.config = { ...this.config, ...config };
  }

  private scheduleNext(): void {
    if (!this.running) return;
    const delay = randomInterval(
      this.config.minIntervalMs,
      this.config.maxIntervalMs,
    );
    this.timerId = setTimeout(() => {
      this.emitRandomEvent();
      this.scheduleNext();
    }, delay);
  }

  private emitRandomEvent(): void {
    const roll = Math.random();
    if (roll < 0.25) {
      this.emitTaskStatusChange();
    } else if (roll < 0.55) {
      this.emitAgentOutput();
    } else if (roll < 0.75) {
      this.emitCostUpdate();
    } else {
      this.emitActivityEvent();
    }
  }

  private emitTaskStatusChange(): void {
    const [from, to] = pick(STATUS_TRANSITIONS);
    this.emit({
      type: "task_status_change",
      taskId: pick(TASK_IDS),
      from,
      to,
      timestamp: new Date().toISOString(),
    });
  }

  private emitAgentOutput(): void {
    const idx = Math.floor(Math.random() * TASK_IDS.length);
    this.emit({
      type: "agent_output",
      taskId: TASK_IDS[idx],
      agentName: AGENT_NAMES[idx],
      line: pick(AGENT_OUTPUT_LINES),
      timestamp: new Date().toISOString(),
    });
  }

  private emitCostUpdate(): void {
    const amount = Math.round((0.001 + Math.random() * 0.01) * 1000) / 1000;
    const total = Math.round((1 + Math.random() * 10) * 100) / 100;
    this.emit({
      type: "cost_update",
      workspaceId: pick(WORKSPACE_IDS),
      amount,
      total,
      timestamp: new Date().toISOString(),
    });
  }

  private emitActivityEvent(): void {
    const entry = pick(ACTIVITY_DESCRIPTIONS);
    this.emit({
      type: "activity_event",
      activityType: entry.activityType,
      title: entry.description.slice(0, 40),
      description: entry.description,
      timestamp: new Date().toISOString(),
    });
  }
}

// ─── Singleton instance ─────────────────────────────────────────────────────

let instance: MockEventEmitter | null = null;

export function getMockEventEmitter(
  config?: MockEventEmitterConfig,
): MockEventEmitter {
  if (!instance) {
    instance = new MockEventEmitter(config);
  } else if (config) {
    instance.configure(config);
  }
  return instance;
}
