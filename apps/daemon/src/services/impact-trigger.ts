/**
 * ImpactTrigger — auto-trigger dependent project tests on task completion.
 *
 * When a task completes and modifies files in a shared library, this service:
 *   1. Uses ImpactGraph to identify affected downstream projects
 *   2. Runs their test suites
 *   3. If tests fail, creates a task to fix the compatibility issue
 *
 * Subscribes to `task.completed` events via autoWire().
 */

import { exec } from "node:child_process";
import { promisify } from "node:util";
import type { EventBus } from "@fennec/core";
import type { Logger } from "../logger.js";
import type { ImpactGraph, ImpactAnalysis } from "./impact-graph.js";

const execAsync = promisify(exec);

// ── Types ──────────────────────────────────────────────

export interface ProjectForTrigger {
  id: string;
  name: string;
  repoPath: string;
  config: Record<string, unknown> | null;
}

export interface ImpactTriggerDeps {
  impactGraph: ImpactGraph;
  projectStore: {
    get(id: string): Promise<ProjectForTrigger | null>;
  };
  taskStore: {
    create(data: unknown): Promise<{ id: string }>;
  };
  eventBus: EventBus;
  log: Logger;
}

export interface TestResult {
  projectId: string;
  projectName: string;
  passed: boolean;
  output: string;
  duration: number;
  error?: string;
}

export interface TriggerResult {
  sourceProjectId: string;
  changedFiles: string[];
  impact: ImpactAnalysis;
  testResults: TestResult[];
  tasksCreated: string[];
}

// ── Factory ────────────────────────────────────────────

export function createImpactTrigger(deps: ImpactTriggerDeps) {
  const { impactGraph, projectStore, taskStore, eventBus, log } = deps;

  /**
   * Run the test suite for a given project.
   */
  async function runProjectTests(projectId: string): Promise<TestResult> {
    const project = await projectStore.get(projectId);
    if (!project) {
      return {
        projectId,
        projectName: "unknown",
        passed: false,
        output: "",
        duration: 0,
        error: "Project not found",
      };
    }

    const testCommand =
      (project.config?.["testCommand"] as string | undefined) ?? "npm test";

    const start = Date.now();
    try {
      const { stdout, stderr } = await execAsync(testCommand, {
        cwd: project.repoPath,
        timeout: 120_000, // 2 minute timeout
        env: { ...process.env, CI: "true" },
      });
      const duration = Date.now() - start;
      log.info(
        { projectId, projectName: project.name, duration, passed: true },
        "Project tests passed",
      );
      return {
        projectId,
        projectName: project.name,
        passed: true,
        output: stdout + (stderr ? `\n${stderr}` : ""),
        duration,
      };
    } catch (err: unknown) {
      const duration = Date.now() - start;
      const error = err instanceof Error ? err.message : String(err);
      const output =
        err && typeof err === "object" && "stdout" in err
          ? String((err as { stdout: string }).stdout)
          : "";
      log.warn(
        { projectId, projectName: project.name, duration, error },
        "Project tests failed",
      );
      return {
        projectId,
        projectName: project.name,
        passed: false,
        output,
        duration,
        error,
      };
    }
  }

  /**
   * Check impact of changed files and trigger tests on affected projects.
   */
  async function checkAndTrigger(
    projectId: string,
    changedFiles: string[],
  ): Promise<TriggerResult> {
    const impact = await impactGraph.analyzeImpact(projectId, changedFiles);

    const testResults: TestResult[] = [];
    const tasksCreated: string[] = [];

    if (impact.affectedProjects.length === 0) {
      log.info(
        { projectId, changedFiles: changedFiles.length },
        "No downstream projects affected",
      );
      return {
        sourceProjectId: projectId,
        changedFiles,
        impact,
        testResults,
        tasksCreated,
      };
    }

    log.info(
      {
        projectId,
        affectedCount: impact.affectedProjects.length,
        riskLevel: impact.riskLevel,
      },
      "Running tests on affected downstream projects",
    );

    // Run tests on all affected projects
    for (const affected of impact.affectedProjects) {
      const result = await runProjectTests(affected.projectId);
      testResults.push(result);

      // If tests failed, create a task to fix the compatibility issue
      if (!result.passed) {
        try {
          const sourceProject = await projectStore.get(projectId);
          const created = await taskStore.create({
            projectId: affected.projectId,
            title: `Fix compatibility issue caused by changes in ${sourceProject?.name ?? projectId}`,
            description: [
              `Changes in project **${sourceProject?.name ?? projectId}** broke tests in **${result.projectName}**.`,
              "",
              "## Changed files",
              ...changedFiles.map((f) => `- \`${f}\``),
              "",
              "## Test output",
              "```",
              result.output.slice(0, 2000),
              "```",
              "",
              result.error ? `## Error\n${result.error}` : "",
            ].join("\n"),
            status: "open",
            priority: impact.riskLevel === "critical" ? "urgent" : "high",
            workflowType: "standard",
          });
          tasksCreated.push(created.id);
          log.info(
            {
              taskId: created.id,
              affectedProjectId: affected.projectId,
              sourceProjectId: projectId,
            },
            "Created compatibility fix task",
          );
        } catch (err) {
          log.error(
            { err, affectedProjectId: affected.projectId },
            "Failed to create compatibility fix task",
          );
        }
      }
    }

    return {
      sourceProjectId: projectId,
      changedFiles,
      impact,
      testResults,
      tasksCreated,
    };
  }

  /**
   * Auto-wire to task.completed events to check impact and trigger tests.
   */
  function autoWire(): void {
    eventBus.on("task.completed", (data) => {
      if (data.filesChanged.length > 0) {
        void checkAndTrigger(data.taskId, data.filesChanged);
      }
    });

    log.info("ImpactTrigger auto-wired to task.completed events");
  }

  return { checkAndTrigger, runProjectTests, autoWire };
}
