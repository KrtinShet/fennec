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

      // Fetch dashboard data
      const dashboard = await client.get<{
        activeThreads?: number;
        runningTasks?: number;
        totalCosts?: number;
        recentThreads?: {
          id: string;
          title?: string;
          status?: string;
          updatedAt?: string;
        }[];
      }>(`/projects/${projectId}/dashboard`);

      console.log(bold("Workspace Status"));
      console.log(dim("─".repeat(40)));
      console.log(`  Active threads:  ${dashboard.activeThreads ?? 0}`);
      console.log(`  Running tasks:   ${dashboard.runningTasks ?? 0}`);
      if (dashboard.totalCosts != null) {
        console.log(`  Total costs:     $${dashboard.totalCosts.toFixed(2)}`);
      }
      console.log();

      const threads = dashboard.recentThreads ?? [];
      if (threads.length > 0) {
        console.log(bold("Recent Threads"));
        for (const t of threads) {
          const status = t.status ? colorStatus(t.status) : "";
          const time = t.updatedAt ? dim(relativeTime(t.updatedAt)) : "";
          console.log(
            `  ${shortId(t.id)}  ${t.title ?? "Untitled"}  ${status}  ${time}`,
          );
        }
      } else {
        console.log(dim("  No recent activity."));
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
