import { Command } from "commander";
import { spawn } from "node:child_process";
import { api } from "../client.js";
import { error, info, warn, chalk } from "../format.js";

interface Project {
  id: string;
  name: string;
  path: string;
}

interface Decision {
  id: string;
  title: string;
  rationale: string;
  alternatives?: string;
  createdAt: string;
}

interface Task {
  id: string;
  title?: string;
  description?: string;
  status: string;
}

export function codeCommand(): Command {
  const cmd = new Command("code")
    .alias("cc")
    .description("Launch Claude Code with Fennec context")
    .option("--print", "Print the context block without launching Claude")
    .option("--task <id>", "Include task context by ID")
    .option("--model <model>", "Model to use (passed to claude --model)")
    .option("--resume <id>", "Resume a previous Claude session")
    .action(
      async (opts: {
        print?: boolean;
        task?: string;
        model?: string;
        resume?: string;
      }) => {
        // 1. Check daemon is reachable
        let projects: Project[];
        try {
          const res = await api.get<Project[]>("/api/projects");
          projects = res.data as Project[];
        } catch {
          error(
            "Cannot reach the Fennec daemon. Start it with: fennec daemon start",
          );
          process.exitCode = 1;
          return;
        }

        // 2. Detect project by matching cwd against registered projects
        const cwd = process.cwd();
        const project = projects.find(
          (p) => cwd === p.path || cwd.startsWith(p.path + "/"),
        );

        if (!project) {
          warn(
            `No registered project matches cwd (${cwd}). Launching Claude without Fennec context.`,
          );
          if (!opts.print) {
            spawnClaude(undefined, opts);
          }
          return;
        }

        info(`Detected project: ${chalk.bold(project.name)} (${project.id})`);

        // 3. Gather context: decisions
        const sections: string[] = [];
        sections.push(`# Fennec Context — ${project.name}`);
        sections.push(`Project ID: ${project.id}`);
        sections.push(`Project path: ${project.path}`);
        sections.push("");

        try {
          const { data } = await api.get<Decision[]>(
            `/api/decisions?projectId=${project.id}`,
          );
          const decisions = data as Decision[];
          if (decisions.length > 0) {
            sections.push("## Decisions");
            for (const d of decisions.slice(0, 20)) {
              sections.push(`- **${d.title}**: ${d.rationale}`);
              if (d.alternatives) {
                sections.push(`  Alternatives considered: ${d.alternatives}`);
              }
            }
            sections.push("");
          }
        } catch {
          // Decisions endpoint unavailable, skip
        }

        // 4. Gather task context if --task provided
        if (opts.task) {
          try {
            const { ok, data } = await api.get<Task>(
              `/api/tasks/${opts.task}`,
            );
            if (ok) {
              const task = data as Task;
              sections.push("## Current Task");
              sections.push(`- **ID**: ${task.id}`);
              sections.push(`- **Title**: ${task.title ?? "Untitled"}`);
              sections.push(`- **Status**: ${task.status}`);
              if (task.description) {
                sections.push(`- **Description**: ${task.description}`);
              }
              sections.push("");
            }
          } catch {
            warn(`Could not fetch task ${opts.task}`);
          }
        }

        // 5. Conventions and patterns
        sections.push("## Conventions");
        sections.push(
          "- Use conventional commits: feat:, fix:, refactor:, test:, docs:, chore:",
        );
        sections.push("- ESM only — use .js extensions in imports");
        sections.push("- TypeScript strict mode with noUnusedLocals/noUnusedParameters");
        sections.push(
          "- Run `pnpm exec turbo run build --filter=\"!@fennec/web\"` before committing",
        );
        sections.push("- No co-authored-by lines in commit messages");
        sections.push("");

        sections.push("## Gotchas");
        sections.push("- tsx dev mode does NOT hot-reload the daemon");
        sections.push(
          "- Strip CLAUDECODE env vars when spawning claude as child process",
        );
        sections.push(
          "- Close stdin after agent spawn to prevent Claude CLI blocking",
        );
        sections.push(
          "- Use `pnpm exec turbo run build --filter=\"!pkg\"` (not pnpm build --filter) for correct shell escaping",
        );
        sections.push("");

        sections.push("## Patterns");
        sections.push("- All stores wrap Drizzle ORM queries (no in-memory fallbacks)");
        sections.push(
          "- Plugin architecture: 8 slots (agent, runtime, workspace, scm, tracker, notifier, knowledge, visual)",
        );
        sections.push(
          "- EventBus for cross-component communication with wildcard support",
        );
        sections.push(
          "- Factory functions over classes when state is simple",
        );
        sections.push("");

        const contextBlock = sections.join("\n");

        // 6. Print or spawn
        if (opts.print) {
          console.log(contextBlock);
          return;
        }

        spawnClaude(contextBlock, opts);
      },
    );

  return cmd;
}

function spawnClaude(
  systemPrompt: string | undefined,
  opts: { model?: string; resume?: string },
): void {
  const args: string[] = [];

  if (systemPrompt) {
    args.push("--system-prompt", systemPrompt);
  }
  if (opts.model) {
    args.push("--model", opts.model);
  }
  if (opts.resume) {
    args.push("--resume", opts.resume);
  }

  // Strip CLAUDECODE env vars from child environment
  const env: Record<string, string> = {};
  for (const [key, val] of Object.entries(process.env)) {
    if (
      val !== undefined &&
      key !== "CLAUDECODE" &&
      !key.startsWith("CLAUDE_CODE_")
    ) {
      env[key] = val;
    }
  }

  info("Launching Claude Code...");

  const child = spawn("claude", args, {
    stdio: "inherit",
    env,
  });

  child.on("error", (err) => {
    error(`Failed to launch claude: ${err.message}`);
    process.exitCode = 1;
  });

  child.on("exit", (exitCode) => {
    process.exitCode = exitCode ?? 0;
  });
}
