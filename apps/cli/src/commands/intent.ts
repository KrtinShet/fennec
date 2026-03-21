import { Command } from "commander";
import { createInterface } from "node:readline";
import { api } from "../client.js";
import { success, error, info, warn, chalk } from "../format.js";

interface DecomposeResult {
  tasks: DecomposedTask[];
  strategy: string;
  parallelGroups?: string[][];
}

interface DecomposedTask {
  title: string;
  description?: string;
  fileScope?: string[];
  dependencies?: string[];
  priority?: string;
}

interface TaskGroup {
  id: string;
  title: string;
}

export function intentCommand(): Command {
  const cmd = new Command("intent")
    .description("Decompose an intent into parallelizable tasks")
    .argument("<intent>", "What you want to build (natural language)")
    .requiredOption("-p, --project <id>", "Project ID")
    .option(
      "-s, --strategy <strategy>",
      "Decomposition strategy (parallel, sequential, auto)",
      "auto",
    )
    .option("-y, --yes", "Skip confirmation and execute immediately")
    .action(
      async (
        intent: string,
        opts: { project: string; strategy: string; yes?: boolean },
      ) => {
        // 1. Verify daemon is reachable
        try {
          await api.get("/api/health");
        } catch {
          error(
            "Cannot reach the Fennec daemon. Start it with: fennec daemon start",
          );
          process.exitCode = 1;
          return;
        }

        // 2. Decompose the intent
        info(`Decomposing intent for project ${chalk.bold(opts.project)}...`);
        console.log(chalk.dim(`  "${intent}"`));
        console.log();

        let result: DecomposeResult;
        try {
          const res = await api.post<DecomposeResult>(
            `/api/projects/${opts.project}/decompose`,
            { intent, strategy: opts.strategy },
          );
          if (!res.ok) {
            error(
              `Decomposition failed: ${JSON.stringify(res.data)}`,
            );
            process.exitCode = 1;
            return;
          }
          result = res.data as DecomposeResult;
        } catch (err) {
          error(err instanceof Error ? err.message : String(err));
          process.exitCode = 1;
          return;
        }

        // 3. Display the decomposition plan
        console.log(
          chalk.bold.underline("Decomposition Plan") +
            chalk.dim(` (strategy: ${result.strategy})`),
        );
        console.log();

        for (let i = 0; i < result.tasks.length; i++) {
          const task = result.tasks[i]!;
          const num = chalk.bold(`${i + 1}.`);
          console.log(`${num} ${chalk.cyan(task.title)}`);
          if (task.description) {
            console.log(chalk.dim(`   ${task.description}`));
          }
          if (task.fileScope && task.fileScope.length > 0) {
            console.log(
              chalk.dim(`   Files: ${task.fileScope.join(", ")}`),
            );
          }
          if (task.dependencies && task.dependencies.length > 0) {
            console.log(
              chalk.dim(`   Depends on: ${task.dependencies.join(", ")}`),
            );
          }
          if (task.priority) {
            console.log(chalk.dim(`   Priority: ${task.priority}`));
          }
        }
        console.log();

        if (result.parallelGroups && result.parallelGroups.length > 0) {
          console.log(chalk.bold("Execution order:"));
          for (let i = 0; i < result.parallelGroups.length; i++) {
            const group = result.parallelGroups[i]!;
            console.log(
              chalk.dim(`  Batch ${i + 1}: `) + group.join(", "),
            );
          }
          console.log();
        }

        console.log(
          chalk.bold(`Total: ${result.tasks.length} tasks`),
        );
        console.log();

        // 4. Ask for confirmation
        if (!opts.yes) {
          const confirmed = await confirm(
            "Proceed with task creation and execution?",
          );
          if (!confirmed) {
            warn("Aborted by user.");
            return;
          }
        }

        // 5. Create tasks and execute
        info("Creating tasks and starting execution...");

        try {
          // Create a task group
          const groupRes = await api.post<TaskGroup>(
            "/api/task-groups",
            {
              projectId: opts.project,
              title: truncate(intent, 100),
            },
          );
          if (!groupRes.ok) {
            error(
              `Failed to create task group: ${JSON.stringify(groupRes.data)}`,
            );
            process.exitCode = 1;
            return;
          }
          const group = groupRes.data as TaskGroup;

          // Create individual tasks
          for (const task of result.tasks) {
            const taskRes = await api.post<{ id: string }>(
              "/api/tasks",
              {
                projectId: opts.project,
                title: task.title,
                description: task.description,
                priority: task.priority ?? "medium",
                groupId: group.id,
              },
            );
            if (!taskRes.ok) {
              warn(`Failed to create task "${task.title}"`);
            }
          }

          // Execute the group
          const execRes = await api.post(
            `/api/task-groups/${group.id}/execute`,
          );
          if (execRes.ok) {
            success(
              `Execution started for group ${group.id} (${result.tasks.length} tasks)`,
            );
            info("Monitor progress with: fennec status");
            info(`Or watch agents: fennec agent list`);
          } else {
            error(
              `Task group created but execution failed: ${JSON.stringify(execRes.data)}`,
            );
            process.exitCode = 1;
          }
        } catch (err) {
          error(err instanceof Error ? err.message : String(err));
          process.exitCode = 1;
        }
      },
    );

  return cmd;
}

function confirm(question: string): Promise<boolean> {
  return new Promise((resolve) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(
      `${chalk.yellow("?")} ${question} ${chalk.dim("[y/N]")} `,
      (answer) => {
        rl.close();
        resolve(
          answer.trim().toLowerCase() === "y" ||
            answer.trim().toLowerCase() === "yes",
        );
      },
    );
  });
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 3) + "..." : s;
}
