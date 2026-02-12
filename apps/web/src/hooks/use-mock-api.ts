"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { Task } from "@/types/task";
import type { SprintWithTasks } from "@/types/sprint";
import type { Message, MessageAttachment } from "@/types/chat";
import type { ActivityEvent } from "@/types/activity";
import type { CostSummary } from "@/types/cost";
import type { Flow, FlowTemplate, FlowRun } from "@/types/flow";
import {
  type ExtendedWorkspace,
  type ExtendedProject,
  type ExtendedThread,
  type AgentRun,
  type CostTimeSeriesPoint,
  type TaskCost,
  type ThreadType,
  MOCK_WORKSPACES,
  getActivityForProject,
  getCostsForProject,
  getRunningTasksForProject,
  getAgentRunForTask,
  getFlowsForProject,
  getFlowTemplates,
  getFlowRunsForFlow,
  getPendingApprovals,
  getSprintsForProject,
} from "@/lib/mock-data";
import {
  storeEmitter,
  getThreadsByProject,
  getThreadById,
  getMessagesByThread,
  getTasksByProject,
  getProjectsByWorkspace,
  createThread as storeCreateThread,
  createUserMessage,
  createAssistantMessage,
  createTask as storeCreateTask,
  updateTask as storeUpdateTask,
  createSprint as storeCreateSprint,
  createProject as storeCreateProject,
} from "@/lib/mock-store";
import { generateMockAIResponse, generatePRDResponse, generateSprintPlanResponse } from "@/lib/mock-ai-responses";

// ─── Helpers ───────────────────────────────────────────────────────────────

function randomDelay(): number {
  return 300 + Math.random() * 500; // 300-800ms
}

function useMockLoader<T>(loader: () => T, deps: unknown[] = []): { data: T | null; loading: boolean } {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setData(null);
    const timer = setTimeout(() => {
      setData(loader());
      setLoading(false);
    }, randomDelay());
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading };
}

// ─── Workspaces ────────────────────────────────────────────────────────────

export function useMockWorkspaces() {
  const [workspaces, setWorkspaces] = useState<ExtendedWorkspace[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<ExtendedWorkspace | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setWorkspaces(MOCK_WORKSPACES);
      setCurrentWorkspace(MOCK_WORKSPACES[0]);
      setLoading(false);
    }, randomDelay());
    return () => clearTimeout(timer);
  }, []);

  return { workspaces, loading, currentWorkspace, setCurrentWorkspace };
}

// ─── Projects ──────────────────────────────────────────────────────────────

export function useMockProjects(workspaceId: string) {
  const [projects, setProjects] = useState<ExtendedProject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setProjects(getProjectsByWorkspace(workspaceId));
      setLoading(false);
    }, randomDelay());
    return () => clearTimeout(timer);
  }, [workspaceId]);

  // Subscribe to store changes
  useEffect(() => {
    return storeEmitter.on("projects", () => {
      setProjects(getProjectsByWorkspace(workspaceId));
    });
  }, [workspaceId]);

  const createProject = useCallback(
    (data: { name: string; repoUrl: string; language: string }): string => {
      return storeCreateProject({ ...data, workspaceId });
    },
    [workspaceId],
  );

  return { projects, loading, createProject };
}

// ─── Tasks ─────────────────────────────────────────────────────────────────

export function useMockTasks(projectId: string, workspaceId: string) {
  const [tasks, setTasks] = useState<(Task & { workspace_id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setTasks(getTasksByProject(projectId));
      setLoading(false);
    }, randomDelay());
    return () => clearTimeout(timer);
  }, [projectId, refreshKey]);

  // Subscribe to store changes
  useEffect(() => {
    return storeEmitter.on("tasks", () => {
      setTasks(getTasksByProject(projectId));
    });
  }, [projectId]);

  const refetch = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const createTask = useCallback(
    (data: {
      title: string;
      description: string;
      priority: Task["priority"];
      model?: string;
      agentHarness?: string;
    }): string => {
      const id = storeCreateTask({ ...data, projectId, workspaceId });

      // Simulate task moving to "running" after 2-3s
      setTimeout(() => {
        storeUpdateTask(id, { status: "running" });

        // Simulate task completing after another 5-8s
        setTimeout(() => {
          const roll = Math.random();
          if (roll < 0.8) {
            storeUpdateTask(id, {
              status: "done",
              completed_at: new Date().toISOString(),
              cost_usd: Math.round((0.05 + Math.random() * 0.4) * 100) / 100,
            });
          } else {
            storeUpdateTask(id, {
              status: "failed",
              error_message: "Test suite failed: 2 assertions did not pass. Check the output log for details.",
            });
          }
        }, 5000 + Math.random() * 3000);
      }, 2000 + Math.random() * 1000);

      return id;
    },
    [projectId, workspaceId],
  );

  const updateTask = useCallback(
    (id: string, updates: Partial<Pick<Task, "status" | "title" | "description" | "priority" | "tags">>) => {
      storeUpdateTask(id, updates);
    },
    [],
  );

  return { tasks, loading, refetch, createTask, updateTask };
}

// ─── Sprints ───────────────────────────────────────────────────────────────

export function useMockSprints(projectId: string, workspaceId: string) {
  const [sprints, setSprints] = useState<SprintWithTasks[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setSprints(getSprintsForProject(projectId));
      setLoading(false);
    }, randomDelay());
    return () => clearTimeout(timer);
  }, [projectId]);

  // Subscribe to store changes
  useEffect(() => {
    return storeEmitter.on("sprints", () => {
      setSprints(getSprintsForProject(projectId));
    });
  }, [projectId]);

  const createSprint = useCallback(
    (data: {
      name: string;
      goal: string;
      taskIds: string[];
      startDate: string;
      endDate: string;
    }): string => {
      return storeCreateSprint({ ...data, workspaceId, projectId });
    },
    [workspaceId, projectId],
  );

  return { sprints, loading, createSprint };
}

// ─── Threads ───────────────────────────────────────────────────────────────

export function useMockThreads(projectId: string, workspaceId: string) {
  const [threads, setThreads] = useState<ExtendedThread[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setThreads(getThreadsByProject(projectId));
      setLoading(false);
    }, randomDelay());
    return () => clearTimeout(timer);
  }, [projectId]);

  // Subscribe to store changes
  useEffect(() => {
    return storeEmitter.on("threads", () => {
      setThreads(getThreadsByProject(projectId));
    });
  }, [projectId]);

  const createThread = useCallback(
    (title: string, type: ThreadType, initialMessage?: string): string => {
      const threadId = storeCreateThread(title, type, workspaceId, projectId);

      if (initialMessage) {
        createUserMessage(threadId, initialMessage);

        // Generate an AI response after a short delay
        setTimeout(() => {
          const aiResponse = generateMockAIResponse(type, initialMessage);
          createAssistantMessage(threadId, aiResponse);
        }, 1000 + Math.random() * 1000);
      }

      return threadId;
    },
    [workspaceId, projectId],
  );

  return { threads, loading, createThread };
}

// ─── Messages ──────────────────────────────────────────────────────────────

export function useMockMessages(threadId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const threadTypeRef = useRef<ThreadType>("freeform");

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setMessages(getMessagesByThread(threadId));
      setLoading(false);
    }, randomDelay());
    return () => clearTimeout(timer);
  }, [threadId]);

  // Subscribe to store changes
  useEffect(() => {
    return storeEmitter.on("messages", () => {
      setMessages(getMessagesByThread(threadId));
    });
  }, [threadId]);

  // Resolve thread type for AI responses
  useEffect(() => {
    const thread = getThreadById(threadId);
    if (thread) {
      threadTypeRef.current = thread.type;
    }
  }, [threadId]);

  const sendMessage = useCallback(
    (content: string, attachments?: MessageAttachment[], threadType?: ThreadType): void => {
      createUserMessage(threadId, content, attachments);

      const type = threadType ?? threadTypeRef.current;
      const lower = content.toLowerCase();

      // Detect slash commands and intent keywords to generate action cards
      const isPRDIntent =
        lower.startsWith('/prd') ||
        /\b(generate|create|draft|write|build)\s+(a\s+)?(prd|product\s+requirements?\s+doc)/i.test(lower) ||
        (attachments && attachments.length > 0 && /\b(requirements?|brief|analyze|review|prd|spec)\b/i.test(lower));
      const hasAttachmentsOnly = attachments && attachments.length > 0 && !lower.trim();
      const isSprintPlanApproval =
        /\b(prd\s+approved|approve\s+prd|generate\s+sprint\s+plan|create\s+sprint\s+from\s+prd)\b/i.test(lower);
      const isTaskIntent =
        lower.startsWith('/task ') ||
        /\b(create|make|add|new)\s+(a\s+)?task\b/.test(lower);
      const isSprintIntent =
        lower.startsWith('/sprint ') ||
        /\b(create|make|plan|start|new)\s+(a\s+)?sprint\b/.test(lower);
      const isHelpCommand = lower.startsWith('/help');

      setTimeout(() => {
        if (isHelpCommand) {
          const helpText = `Here are the available commands:\n\n` +
            `**/prd** -- Generate a PRD from attached files or requirements\n` +
            `**/task** [title] -- Create a new task\n` +
            `**/sprint** [name] -- Create a new sprint\n` +
            `**/plan** -- Start a planning session\n` +
            `**/notes** -- Extract requirements from meeting notes\n` +
            `**/status** -- Get a project status summary\n` +
            `**/cost** -- Estimate cost for a task or sprint\n` +
            `**/help** -- Show this help message\n\n` +
            `You can also drop files into chat and I'll analyze them, or describe what you want in natural language.`;
          createAssistantMessage(threadId, helpText);
        } else if (isPRDIntent || hasAttachmentsOnly) {
          // PRD generation from attached files or explicit command
          const sourceName = attachments?.[0]?.name;
          const introMsg = sourceName
            ? `I've analyzed **${sourceName}**${attachments!.length > 1 ? ` and ${attachments!.length - 1} other file(s)` : ''}. Here's the generated PRD based on the extracted requirements:`
            : `I've analyzed your requirements. Here's the generated PRD:`;
          createAssistantMessage(threadId, introMsg);

          // Generate PRD card after a short delay
          setTimeout(() => {
            const prdJson = generatePRDResponse(sourceName);
            createAssistantMessage(threadId, prdJson, 'prd_draft');
          }, 800);
        } else if (isSprintPlanApproval) {
          // Generate sprint plan after PRD approval
          createAssistantMessage(threadId, `PRD approved! Generating sprint plan with task breakdown...`);
          setTimeout(() => {
            const sprintPlanJson = generateSprintPlanResponse();
            createAssistantMessage(threadId, sprintPlanJson, 'sprint_plan');
          }, 800);
        } else if (isTaskIntent) {
          const titleMatch = content.match(/^\/task\s+(.+)/i);
          const naturalMatch = content.match(/(?:create|make|add|new)\s+(?:a\s+)?task\s+(?:for|to|called|named|about|:)?\s*(.+)/i);
          const extractedTitle = titleMatch?.[1]?.trim() || naturalMatch?.[1]?.trim() || 'New task from chat';

          const taskAction = JSON.stringify({
            type: 'task_action',
            title: extractedTitle.slice(0, 100),
            description: `Task created from chat: ${extractedTitle}`,
            priority: 'medium' as const,
            tags: ['from-chat'],
            reasoning: `Based on your request, I'll create a task for "${extractedTitle}". You can adjust the priority and description before creating it.`,
          });
          createAssistantMessage(threadId, taskAction, 'task_action');
        } else if (isSprintIntent) {
          const nameMatch = content.match(/^\/sprint\s+(.+)/i);
          const naturalMatch = content.match(/(?:create|make|plan|start|new)\s+(?:a\s+)?sprint\s+(?:for|to|called|named|about|:)?\s*(.+)/i);
          const extractedName = nameMatch?.[1]?.trim() || naturalMatch?.[1]?.trim() || 'New Sprint';

          const now = new Date();
          const startDate = now.toISOString().slice(0, 10);
          const endDate = new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10);

          const sprintAction = JSON.stringify({
            type: 'sprint_action',
            name: extractedName.slice(0, 80),
            goal: `Sprint goal: ${extractedName}`,
            suggestedTasks: [
              { title: 'Define requirements and scope', priority: 'high' as const },
              { title: 'Implement core functionality', priority: 'high' as const },
              { title: 'Write tests and documentation', priority: 'medium' as const },
            ],
            startDate,
            endDate,
            reasoning: `I'll set up a 2-week sprint for "${extractedName}". Review the suggested tasks and adjust as needed before creating.`,
          });
          createAssistantMessage(threadId, sprintAction, 'sprint_action');
        } else {
          const aiResponse = generateMockAIResponse(type, content);
          createAssistantMessage(threadId, aiResponse);
        }
      }, 1000 + Math.random() * 1000);
    },
    [threadId],
  );

  return { messages, loading, sendMessage };
}

// ─── Activity ──────────────────────────────────────────────────────────────

export function useMockActivity(projectId: string) {
  const { data, loading } = useMockLoader(
    () => getActivityForProject(projectId),
    [projectId],
  );

  return {
    events: (data ?? []) as ActivityEvent[],
    loading,
  };
}

// ─── Costs ─────────────────────────────────────────────────────────────────

interface CostHookResult {
  summary: CostSummary | null;
  timeSeries: CostTimeSeriesPoint[];
  taskCosts: TaskCost[];
  budgetLimit: number;
  loading: boolean;
}

export function useMockCosts(projectId: string): CostHookResult {
  const { data, loading } = useMockLoader(
    () => getCostsForProject(projectId),
    [projectId],
  );

  return {
    summary: data?.summary ?? null,
    timeSeries: data?.timeSeries ?? [],
    taskCosts: data?.taskCosts ?? [],
    budgetLimit: data?.budgetLimit ?? 0,
    loading,
  };
}

// ─── Dashboard (composite hook) ────────────────────────────────────────────

interface DashboardData {
  runningTasks: (Task & { workspace_id: string; agentRun?: AgentRun })[];
  sprintProgress: {
    active: SprintWithTasks | null;
    completedCount: number;
    totalCount: number;
    percentage: number;
  };
  costBurn: {
    summary: CostSummary | null;
    todayCost: number;
    budgetLimit: number;
    budgetUsedPercent: number;
  };
  recentActivity: ActivityEvent[];
  loading: boolean;
}

export function useMockDashboard(projectId: string): DashboardData {
  const initialData: DashboardData = {
    runningTasks: [],
    sprintProgress: { active: null, completedCount: 0, totalCount: 0, percentage: 0 },
    costBurn: { summary: null, todayCost: 0, budgetLimit: 0, budgetUsedPercent: 0 },
    recentActivity: [],
    loading: true,
  };
  const [data, setData] = useState<DashboardData>(initialData);
  const loadingRef = useRef(true);

  useEffect(() => {
    loadingRef.current = true;

    const timer = setTimeout(() => {
      // Running tasks with agent runs
      const running = getRunningTasksForProject(projectId).map((t: Task & { workspace_id: string }) => ({
        ...t,
        agentRun: getAgentRunForTask(t.id),
      }));

      // Sprint progress
      const sprintsData = getSprintsForProject(projectId);
      const activeSprint = sprintsData.find((s: SprintWithTasks) => s.status === "active") ?? null;
      const completedCount = activeSprint
        ? activeSprint.tasks.filter((t: { id: string; title: string; status: string; priority: string }) => t.status === "done").length
        : 0;
      const totalCount = activeSprint ? activeSprint.tasks.length : 0;

      // Cost burn
      const costs = getCostsForProject(projectId);
      const todayCost = costs?.timeSeries[costs.timeSeries.length - 1]?.total_usd ?? 0;
      const budgetLimit = costs?.budgetLimit ?? 0;
      const budgetUsedPercent = budgetLimit > 0
        ? Math.round(((costs?.summary?.total_usd ?? 0) / budgetLimit) * 100)
        : 0;

      // Recent activity (last 10)
      const activity = getActivityForProject(projectId)
        .sort((a: ActivityEvent, b: ActivityEvent) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 10);

      setData({
        runningTasks: running,
        sprintProgress: {
          active: activeSprint,
          completedCount,
          totalCount,
          percentage: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0,
        },
        costBurn: {
          summary: costs?.summary ?? null,
          todayCost,
          budgetLimit,
          budgetUsedPercent,
        },
        recentActivity: activity,
        loading: false,
      });
    }, randomDelay());

    return () => clearTimeout(timer);
  }, [projectId]);

  return data;
}

// ─── Flows ──────────────────────────────────────────────────────────────

interface FlowsHookResult {
  flows: Flow[];
  templates: FlowTemplate[];
  loading: boolean;
}

export function useMockFlows(projectId: string): FlowsHookResult {
  const { data, loading } = useMockLoader(
    () => ({
      flows: getFlowsForProject(projectId),
      templates: getFlowTemplates(),
    }),
    [projectId],
  );

  return {
    flows: data?.flows ?? [],
    templates: data?.templates ?? [],
    loading,
  };
}

// ─── Flow Runs ──────────────────────────────────────────────────────────

interface FlowRunsHookResult {
  runs: FlowRun[];
  loading: boolean;
}

export function useMockFlowRuns(flowId: string): FlowRunsHookResult {
  const { data, loading } = useMockLoader(
    () => getFlowRunsForFlow(flowId),
    [flowId],
  );

  return {
    runs: data ?? [],
    loading,
  };
}

// ─── Flow Approvals ─────────────────────────────────────────────────────

interface FlowApprovalsHookResult {
  approvals: FlowRun[];
  loading: boolean;
}

export function useMockFlowApprovals(projectId: string): FlowApprovalsHookResult {
  const { data, loading } = useMockLoader(
    () => getPendingApprovals(projectId),
    [projectId],
  );

  return {
    approvals: data ?? [],
    loading,
  };
}
