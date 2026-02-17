import { Command } from "commander";
import { ApiClient } from "../lib/client.js";
import {
  printTable,
  printError,
  shortId,
  colorStatus,
  relativeTime,
} from "../lib/format.js";
import { resolveProjectId } from "../lib/resolve-project-id.js";

export const taskCommand = new Command("task").description("Manage tasks");

taskCommand
  .command("list")
  .description("List tasks")
  .option("--status <status>", "Filter by status")
  .option("--thread <id>", "Filter by thread ID")
  .option("--project <id>", "Project ID")
  .action(
    async (opts: { status?: string; thread?: string; project?: string }) => {
      try {
        const client = new ApiClient();
        const projectId = resolveProjectId(opts.project);

        let path = `/projects/${projectId}/tasks`;
        const params = new URLSearchParams();
        if (opts.status) params.set("status", opts.status);
        const qs = params.toString();
        if (qs) path += `?${qs}`;

        const result = await client.get<
          {
            id: string;
            title?: string;
            status?: string;
            priority?: string;
            threadId?: string;
            updatedAt?: string;
          }[]
        >(path);

        let rows = Array.isArray(result) ? result : [];
        if (opts.thread) {
          rows = rows.filter((r) => r.threadId === opts.thread);
        }

        printTable(
          [
            {
              header: "ID",
              key: "id",
              width: 10,
              format: (v) => shortId(String(v)),
            },
            { header: "Title", key: "title", width: 35 },
            {
              header: "Status",
              key: "status",
              width: 12,
              format: (v) => colorStatus(String(v ?? "")),
            },
            { header: "Priority", key: "priority", width: 10 },
            {
              header: "Thread",
              key: "threadId",
              width: 10,
              format: (v) => (v ? shortId(String(v)) : ""),
            },
            {
              header: "Updated",
              key: "updatedAt",
              width: 10,
              format: (v) => (v ? relativeTime(String(v)) : ""),
            },
          ],
          rows as Record<string, unknown>[],
        );
      } catch (err) {
        printError((err as Error).message);
        process.exit(1);
      }
    },
  );
