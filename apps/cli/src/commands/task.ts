import { Command } from "commander";
import { api } from "../client.js";
import { success, error, table, statusColor } from "../format.js";

interface Task {
  id: string;
  title?: string;
  name?: string;
  status: string;
  projectId?: string;
  priority?: string;
}

export function taskCommand(): Command {
  const cmd = new Command("task").description("Manage tasks");

  cmd
    .command("list")
    .description("List tasks")
    .option("-p, --project <id>", "Filter by project ID")
    .option("-s, --status <status>", "Filter by status")
    .action(async (opts: { project?: string; status?: string }) => {
      try {
        const params = new URLSearchParams();
        if (opts.project) params.set("projectId", opts.project);
        if (opts.status) params.set("status", opts.status);

        const qs = params.toString();
        const path = `/api/tasks${qs ? `?${qs}` : ""}`;
        const { data } = await api.get<Task[]>(path);
        const tasks = data as Task[];

        table(
          ["ID", "Title", "Status", "Priority", "Project"],
          tasks.map((t) => [
            t.id,
            t.title ?? t.name ?? "",
            statusColor(t.status),
            t.priority ?? "-",
            t.projectId ?? "-",
          ]),
        );
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  cmd
    .command("create")
    .description("Create a new task")
    .requiredOption("-p, --project <id>", "Project ID")
    .requiredOption("-t, --title <title>", "Task title")
    .option("-d, --description <desc>", "Task description")
    .option("--priority <priority>", "Priority (low/medium/high)", "medium")
    .action(
      async (opts: {
        project: string;
        title: string;
        description?: string;
        priority: string;
      }) => {
        try {
          const { ok, data } = await api.post<Task>("/api/tasks", {
            projectId: opts.project,
            title: opts.title,
            description: opts.description,
            priority: opts.priority,
          });
          if (ok) {
            success(`Created task "${opts.title}" (${(data as Task).id})`);
          } else {
            error(`Failed to create task: ${JSON.stringify(data)}`);
            process.exitCode = 1;
          }
        } catch (err) {
          error(err instanceof Error ? err.message : String(err));
          process.exitCode = 1;
        }
      },
    );

  cmd
    .command("status")
    .description("Show task details")
    .argument("<id>", "Task ID")
    .action(async (id: string) => {
      try {
        const { ok, data } = await api.get<Task>(`/api/tasks/${id}`);
        if (!ok) {
          error(`Task not found: ${id}`);
          process.exitCode = 1;
          return;
        }
        const t = data as Task;
        console.log(`ID:       ${t.id}`);
        console.log(`Title:    ${t.title ?? t.name ?? ""}`);
        console.log(`Status:   ${statusColor(t.status)}`);
        if (t.priority) console.log(`Priority: ${t.priority}`);
        if (t.projectId) console.log(`Project:  ${t.projectId}`);
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  return cmd;
}
