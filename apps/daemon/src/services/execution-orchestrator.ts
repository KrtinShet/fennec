/**
 * ExecutionOrchestrator — role-based task execution pipeline.
 *
 * Takes an execution request, classifies the task via @fennec/roles,
 * routes it to a role sequence, and runs each role through the
 * SessionManager. After the worker role completes, runs VerificationGate.
 * If verification fails, dispatches the fixer role and re-verifies.
 *
 * Events emitted:
 * - execution:classified  — task classified with complexity + role sequence
 * - execution:planned     — role sequence finalized after skip conditions
 * - execution:dispatch    — a role session is being dispatched
 * - execution:stuck       — stuck detector flagged a session
 * - execution:completed   — full pipeline finished (success or failure)
 */

import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import pino from "pino";
import {
  classifyTask,
  routeTask,
  getRole,
  applySkipConditions,
} from "@fennec/roles";
import type {
  RoleName,
  TaskClassification,
  RoleSequence,
  RoleDefinition,
  ModelTier,
} from "@fennec/roles";
import type { SessionManager, SessionResult } from "./session-manager.js";
import type { VerificationGate, VerificationResult } from "./verification-gate.js";
import type { BudgetManager } from "./budget-manager.js";
import type { StuckDetector, StuckCheckResult } from "./stuck-detector.js";
import type { AttentionService } from "./attention-service.js";
import type { TimelineService } from "./timeline-service.js";
import type { Logger } from "../logger.js";

// ── Types ──────────────────────────────────────────────

export interface ExecutionRequest {
  taskId: string;
  projectId: string;
  projectPath: string;
  title: string;
  description?: string;
  fileScope?: string[];
  tags?: string[];
  affectedPackages?: string[];
}

export type ExecutionStatus = "running" | "completed" | "failed" | "cancelled";

export interface RoleExecution {
  role: RoleName;
  sessionId: string;
  modelTier: ModelTier;
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  startedAt?: Date;
  completedAt?: Date;
  cost: number;
  tokensUsed: number;
  output?: string;
  error?: string;
}

export interface ExecutionResult {
  taskId: string;
  status: ExecutionStatus;
  roles: RoleExecution[];
  totalCost: number;
  totalDuration: number;
  verification?: VerificationResult;
  classification?: TaskClassification;
  error?: string;
}

export interface ExecutionState {
  id: string;
  request: ExecutionRequest;
  status: ExecutionStatus;
  classification: TaskClassification;
  sequence: RoleSequence;
  roles: RoleExecution[];
  startedAt: Date;
  completedAt?: Date;
  verification?: VerificationResult;
  fixerAttempts: number;
  error?: string;
}

/** Callback invoked to actually dispatch an agent for a role. */
export type RoleDispatcher = (
  sessionId: string,
  role: RoleDefinition,
  request: ExecutionRequest,
  modelTier: ModelTier,
) => Promise<SessionResult>;

export interface ExecutionOrchestratorDeps {
  sessionManager: SessionManager;
  verificationGate: VerificationGate;
  budgetManager: BudgetManager;
  stuckDetector: StuckDetector;
  attentionService: AttentionService;
  timelineService: TimelineService;
  dispatcher: RoleDispatcher;
  maxFixerAttempts?: number;
  log?: Logger;
}

// ── ExecutionOrchestrator ──────────────────────────────

export class ExecutionOrchestrator extends EventEmitter {
  private executions = new Map<string, ExecutionState>();
  private taskToExecution = new Map<string, string>();
  private sessionManager: SessionManager;
  private verificationGate: VerificationGate;
  private budgetManager: BudgetManager;
  private stuckDetector: StuckDetector;
  private attentionService: AttentionService;
  private timelineService: TimelineService;
  private dispatcher: RoleDispatcher;
  private maxFixerAttempts: number;
  private log: Logger;

  constructor(deps: ExecutionOrchestratorDeps) {
    super();
    this.sessionManager = deps.sessionManager;
    this.verificationGate = deps.verificationGate;
    this.budgetManager = deps.budgetManager;
    this.stuckDetector = deps.stuckDetector;
    this.attentionService = deps.attentionService;
    this.timelineService = deps.timelineService;
    this.dispatcher = deps.dispatcher;
    this.maxFixerAttempts = deps.maxFixerAttempts ?? 2;
    this.log = deps.log ?? pino({ name: "execution-orchestrator", level: "info" });
  }

  /**
   * Execute a task through the full role-based pipeline.
   */
  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const executionId = randomUUID();
    const startedAt = new Date();

    this.log.info(
      { executionId, taskId: request.taskId, title: request.title },
      "Starting orchestrated execution",
    );

    // 1. Classify the task
    const classification = classifyTask({
      title: request.title,
      description: request.description,
      fileScope: request.fileScope,
      tags: request.tags,
    });

    this.log.info(
      { executionId, complexity: classification.complexity, estimatedTokens: classification.estimatedTokens },
      "Task classified",
    );
    this.emit("execution:classified", { executionId, taskId: request.taskId, classification });

    // 2. Route to role sequence
    const rawSequence = routeTask(classification);

    // Apply skip conditions based on current state
    const activeConditions = this.buildActiveConditions(request, classification);
    const sequence = applySkipConditions(rawSequence, activeConditions);

    this.log.info(
      { executionId, roles: sequence.roles, parallel: sequence.parallel },
      "Role sequence planned",
    );
    this.emit("execution:planned", {
      executionId,
      taskId: request.taskId,
      roles: sequence.roles,
      parallel: sequence.parallel,
    });

    // 3. Check budget
    const budgetCheck = this.budgetManager.shouldProceed(request.projectId);
    if (!budgetCheck.proceed) {
      this.log.warn(
        { executionId, taskId: request.taskId, reason: budgetCheck.reason },
        "Execution blocked by budget",
      );

      return {
        taskId: request.taskId,
        status: "failed",
        roles: [],
        totalCost: 0,
        totalDuration: Date.now() - startedAt.getTime(),
        classification,
        error: budgetCheck.reason ?? "Budget exceeded",
      };
    }

    // 4. Initialize execution state
    const state: ExecutionState = {
      id: executionId,
      request,
      status: "running",
      classification,
      sequence,
      roles: [],
      startedAt,
      fixerAttempts: 0,
    };

    this.executions.set(executionId, state);
    this.taskToExecution.set(request.taskId, executionId);

    // 5. Execute role sequence
    try {
      await this.executeSequence(state);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      state.status = "failed";
      state.error = errorMsg;
      this.log.error({ executionId, error: errorMsg }, "Execution failed with unexpected error");
    }

    state.completedAt = new Date();

    const totalCost = state.roles.reduce((sum, r) => sum + r.cost, 0);
    const totalDuration = state.completedAt.getTime() - state.startedAt.getTime();

    const result: ExecutionResult = {
      taskId: request.taskId,
      status: state.status,
      roles: state.roles,
      totalCost,
      totalDuration,
      verification: state.verification,
      classification,
      error: state.error,
    };

    this.log.info(
      { executionId, taskId: request.taskId, status: state.status, totalCost, totalDuration },
      "Execution completed",
    );
    this.emit("execution:completed", result);

    return result;
  }

  /**
   * Get the execution state for a task.
   */
  getByTaskId(taskId: string): ExecutionState | undefined {
    const executionId = this.taskToExecution.get(taskId);
    if (!executionId) return undefined;
    return this.executions.get(executionId);
  }

  /**
   * Get all active executions.
   */
  getActive(): ExecutionState[] {
    const results: ExecutionState[] = [];
    for (const state of this.executions.values()) {
      if (state.status === "running") {
        results.push(state);
      }
    }
    return results;
  }

  /**
   * Cancel a running execution.
   */
  cancel(taskId: string): boolean {
    const state = this.getByTaskId(taskId);
    if (!state || state.status !== "running") return false;

    state.status = "cancelled";
    state.completedAt = new Date();
    state.error = "Cancelled by user";

    this.log.info({ executionId: state.id, taskId }, "Execution cancelled");
    return true;
  }

  /**
   * Clean up completed executions.
   */
  dispose(): void {
    this.executions.clear();
    this.taskToExecution.clear();
    this.removeAllListeners();
  }

  // ── Internal ─────────────────────────────────────────

  /**
   * Walk through the role sequence, dispatching each role.
   * After the worker role, run verification. If it fails, run fixer.
   */
  private async executeSequence(state: ExecutionState): Promise<void> {
    const { sequence } = state;
    let i = 0;

    while (i < sequence.roles.length) {
      if (state.status !== "running") return;

      const roleName = sequence.roles[i]!;
      const canParallelWithNext = sequence.parallel[i] ?? false;

      if (canParallelWithNext && i + 1 < sequence.roles.length) {
        const nextRoleName = sequence.roles[i + 1]!;

        // Run two roles in parallel
        this.log.info(
          { executionId: state.id, roles: [roleName, nextRoleName] },
          "Dispatching parallel roles",
        );

        const [result1, result2] = await Promise.all([
          this.dispatchRole(state, roleName),
          this.dispatchRole(state, nextRoleName),
        ]);

        state.roles.push(result1, result2);

        // If either failed, abort
        if (result1.status === "failed" || result2.status === "failed") {
          state.status = "failed";
          state.error = `Role failed: ${result1.status === "failed" ? roleName : nextRoleName}`;
          return;
        }

        i += 2;
      } else {
        // Sequential execution
        const roleResult = await this.dispatchRole(state, roleName);
        state.roles.push(roleResult);

        if (roleResult.status === "failed") {
          state.status = "failed";
          state.error = `Role failed: ${roleName}`;
          return;
        }

        i += 1;
      }

      // After the worker role completes, run verification
      if (roleName === "worker" && state.status === "running") {
        await this.runVerificationPhase(state);
        if (state.status !== "running") return;
      }
    }

    // All roles completed successfully
    if (state.status === "running") {
      state.status = "completed";
    }
  }

  /**
   * Dispatch a single role: create session, run agent, track results.
   */
  private async dispatchRole(state: ExecutionState, roleName: RoleName): Promise<RoleExecution> {
    const { request } = state;
    const roleDef = getRole(roleName);

    // Get effective model tier (budget pressure may override)
    const budgetStatus = this.budgetManager.getStatus(request.projectId);
    const effectiveTier: ModelTier = budgetStatus.modelTierOverride ?? roleDef.modelTier;

    const roleExecution: RoleExecution = {
      role: roleName,
      sessionId: "",
      modelTier: effectiveTier,
      status: "pending",
      cost: 0,
      tokensUsed: 0,
    };

    // Create session
    const sessionId = this.sessionManager.createSession({
      taskId: request.taskId,
      projectId: request.projectId,
      projectPath: request.projectPath,
      role: roleName,
      compiledContext: `${roleDef.systemPrompt}\n\nTask: ${request.title}\n${request.description ?? ""}`,
      modelTier: effectiveTier,
      timeoutMinutes: roleDef.timeoutMinutes,
      maxRetries: roleDef.maxRetries,
    });

    roleExecution.sessionId = sessionId;

    // Update attention state
    void this.attentionService.updateState(sessionId, {
      sessionId,
      taskId: request.taskId,
      projectId: request.projectId,
      state: "working",
      title: `${roleName}: ${request.title}`,
    });

    // Track timeline
    void this.timelineService.recordEvent({
      sessionId,
      taskId: request.taskId,
      projectId: request.projectId,
      kind: "session_start",
      metadata: { role: roleName, modelTier: effectiveTier },
    });

    // Track stuck detection
    this.stuckDetector.track(request.taskId, sessionId);

    this.log.info(
      { executionId: state.id, role: roleName, sessionId, modelTier: effectiveTier },
      "Dispatching role",
    );
    this.emit("execution:dispatch", {
      executionId: state.id,
      taskId: request.taskId,
      role: roleName,
      sessionId,
      modelTier: effectiveTier,
    });

    // Start session and dispatch agent
    this.sessionManager.startSession(sessionId);
    roleExecution.status = "running";
    roleExecution.startedAt = new Date();

    try {
      const result = await this.dispatcher(sessionId, roleDef, request, effectiveTier);

      // Complete session
      this.sessionManager.completeSession(sessionId, result);

      roleExecution.status = "completed";
      roleExecution.completedAt = new Date();
      roleExecution.cost = result.cost;
      roleExecution.tokensUsed = result.tokensUsed;
      roleExecution.output = result.output;

      // Record cost
      this.budgetManager.recordCost({
        taskId: request.taskId,
        sessionId,
        projectId: request.projectId,
        model: effectiveTier,
        promptTokens: 0,
        completionTokens: 0,
        cost: result.cost,
        timestamp: new Date(),
      });

      // Update attention
      void this.attentionService.updateState(sessionId, { state: "completed" });

      // Check for stuck
      const stuckCheck = this.stuckDetector.check(request.taskId);
      if (stuckCheck.stuck) {
        this.handleStuck(state, sessionId, stuckCheck);
      }

    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);

      const failResult = this.sessionManager.failSession(sessionId, errorMsg);

      roleExecution.status = "failed";
      roleExecution.completedAt = new Date();
      roleExecution.error = errorMsg;

      void this.attentionService.updateState(sessionId, {
        state: "failed",
        reason: errorMsg,
      });

      this.log.error(
        { executionId: state.id, role: roleName, sessionId, error: errorMsg, shouldRetry: failResult.shouldRetry },
        "Role dispatch failed",
      );
    } finally {
      // Record end in timeline
      void this.timelineService.recordEvent({
        sessionId,
        taskId: request.taskId,
        projectId: request.projectId,
        kind: "session_end",
        metadata: { role: roleName, status: roleExecution.status },
      });

      // Clean up stuck tracking
      this.stuckDetector.cleanup(request.taskId);
    }

    return roleExecution;
  }

  /**
   * Run the verification gate. If it fails, dispatch the fixer role and re-verify.
   */
  private async runVerificationPhase(state: ExecutionState): Promise<void> {
    const { request } = state;

    this.log.info(
      { executionId: state.id, taskId: request.taskId },
      "Running verification gate",
    );

    const verificationResult = await this.verificationGate.verify({
      projectPath: request.projectPath,
      affectedPackages: request.affectedPackages ?? [],
    });

    state.verification = verificationResult;

    if (verificationResult.passed) {
      this.log.info(
        { executionId: state.id, taskId: request.taskId },
        "Verification passed",
      );
      return;
    }

    // Verification failed — try fixer role
    this.log.warn(
      {
        executionId: state.id,
        taskId: request.taskId,
        failedChecks: verificationResult.checks.filter((c) => !c.passed).map((c) => c.name),
      },
      "Verification failed, attempting fixer role",
    );

    while (state.fixerAttempts < this.maxFixerAttempts && state.status === "running") {
      state.fixerAttempts++;

      // Build diagnostic context from failed checks
      const diagnostics = verificationResult.checks
        .filter((c) => !c.passed)
        .map((c) => `${c.name}: ${c.output}`)
        .join("\n\n");

      // Temporarily augment the request description for the fixer
      const fixerRequest: ExecutionRequest = {
        ...request,
        description: `${request.description ?? ""}\n\n--- VERIFICATION FAILURES ---\n${diagnostics}`,
      };

      const fixerResult = await this.dispatchRole(
        { ...state, request: fixerRequest },
        "fixer",
      );
      state.roles.push(fixerResult);

      if (fixerResult.status === "failed") {
        this.log.error(
          { executionId: state.id, attempt: state.fixerAttempts },
          "Fixer role failed",
        );
        state.status = "failed";
        state.error = "Fixer role failed after verification failure";
        return;
      }

      // Re-verify after fix
      const reVerify = await this.verificationGate.verify({
        projectPath: request.projectPath,
        affectedPackages: request.affectedPackages ?? [],
      });

      state.verification = reVerify;

      if (reVerify.passed) {
        this.log.info(
          { executionId: state.id, attempt: state.fixerAttempts },
          "Verification passed after fixer",
        );
        return;
      }

      this.log.warn(
        { executionId: state.id, attempt: state.fixerAttempts, maxAttempts: this.maxFixerAttempts },
        "Verification still failing after fixer attempt",
      );
    }

    // Exhausted fixer attempts
    state.status = "failed";
    state.error = `Verification failed after ${state.fixerAttempts} fixer attempts`;
  }

  /**
   * Handle stuck detection results.
   */
  private handleStuck(state: ExecutionState, sessionId: string, check: StuckCheckResult): void {
    this.log.warn(
      { executionId: state.id, sessionId, reason: check.reason, action: check.action },
      "Stuck detected during execution",
    );

    this.emit("execution:stuck", {
      executionId: state.id,
      taskId: state.request.taskId,
      sessionId,
      reason: check.reason,
      action: check.action,
      details: check.details,
    });

    if (check.action === "kill") {
      this.sessionManager.markStuck(sessionId, check.details ?? "Hard timeout");
    }
  }

  /**
   * Build active skip conditions for role sequence filtering.
   */
  private buildActiveConditions(
    request: ExecutionRequest,
    classification: TaskClassification,
  ): ReadonlySet<string> {
    const conditions = new Set<string>();

    // Check budget pressure for reviewer skip condition
    const budgetStatus = this.budgetManager.getStatus(request.projectId);
    if (budgetStatus.pressure > 0.8) {
      conditions.add("budget_pressure > 0.8");
    }

    // Check if external deps are needed
    if (!classification.requiresResearch) {
      conditions.add("no_external_deps");
    }

    return conditions;
  }
}
