import { Command } from "commander";
import { ApiClient } from "../lib/client.js";
import { loadConfig } from "../lib/config.js";
import {
  printError,
  bold,
  dim,
  colorStatus,
  shortId,
  relativeTime,
} from "../lib/format.js";

export const statusCommand = new Command("status")
  .description("Show workspace overview and active threads")
  .option("--project <id>", "Project ID")
  .action(async (opts: { project?: string }) => {
    try {
      const client = new ApiClient();
      const projectId = resolveProjectId(opts.project);

      const dashboard = await client.get<{
        runningTasks?: {
          id: string;
          title?: string;
          status?: string;
          priority?: string;
        }[];
        sprintProgress?: {
          active?: { name?: string; status?: string };
          completedCount?: number;
          totalCount?: number;
          percentage?: number;
        };
        costBurn?: {
          summary?: { total_usd?: number };
          todayCost?: number;
          budgetLimit?: number;
        };
        recentActivity?: {
          id: string;
          type?: string;
          description?: string;
          createdAt?: string;
        }[];
      }>(`/projects/${projectId}/dashboard`);

      const tasks = dashboard.runningTasks ?? [];
      const sprint = dashboard.sprintProgress;
      const cost = dashboard.costBurn;

      console.log(bold("Workspace Status"));
      console.log(dim("─".repeat(40)));
      console.log(`  Running tasks:   ${tasks.length}`);
      if (sprint?.active) {
        console.log(
          `  Sprint:          ${sprint.active.name ?? "Active"} (${sprint.completedCount ?? 0}/${sprint.totalCount ?? 0} done)`,
        );
      }
      if (cost?.summary?.total_usd != null) {
        console.log(`  Total costs:     $${cost.summary.total_usd.toFixed(2)}`);
      }
      if (cost?.todayCost != null) {
        console.log(`  Today's cost:    $${cost.todayCost.toFixed(2)}`);
      }
      console.log();

      if (tasks.length > 0) {
        console.log(bold("Running Tasks"));
        for (const t of tasks) {
          const status = t.status ? colorStatus(t.status) : "";
          const priority = t.priority ? dim(`[${t.priority}]`) : "";
          console.log(
            `  ${shortId(t.id)}  ${t.title ?? "Untitled"}  ${status}  ${priority}`,
          );
        }
      } else {
        console.log(dim("  No running tasks."));
      }
    } catch (err) {
      printError((err as Error).message);
      process.exit(1);
    }
  });

function resolveProjectId(explicit?: string): string {
  if (explicit) return explicit;
  const config = loadConfig();
  if (config.defaultProjectId) return config.defaultProjectId;
  console.error(
    "No project specified. Use --project <id> or set a default with `fennec workspace switch`.",
  );
  process.exit(1);
}
