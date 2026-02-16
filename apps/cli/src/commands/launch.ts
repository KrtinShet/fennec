import { Command } from "commander";
import { spawnSync } from "node:child_process";
import {
  writeFileSync,
  unlinkSync,
  existsSync,
  readFileSync,
  mkdirSync,
} from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import {
  HARNESS_DEFINITIONS,
  detectAvailableHarnesses,
} from "../harness/index.js";

export const launchCommand = new Command("launch")
  .description("Launch an agent harness with Fennec context")
  .argument(
    "<harness>",
    "Harness to launch (claude, gemini, codex, amp, opencode)",
  )
  .option("-p, --project <id>", "Project ID")
  .option("-t, --thread <id>", "Thread ID")
  .option("-w, --workspace <id>", "Workspace ID")
  .option("--no-context", "Launch without injecting Fennec context")
  .action(async (harness: string, options) => {
    // Validate harness
    const def = HARNESS_DEFINITIONS.find((h) => h.id === harness);
    if (!def) {
      const available = HARNESS_DEFINITIONS.map((h) => h.id).join(", ");
      console.error(`Unknown harness: "${harness}". Available: ${available}`);
      process.exit(1);
    }

    // Check if harness is installed
    const detected = detectAvailableHarnesses();
    const harnessInfo = detected.find((h) => h.id === harness);
    if (!harnessInfo) {
      console.error(
        `Harness "${def.name}" (${def.command}) is not installed or not in PATH.`,
      );
      console.error(
        `Install it and try again, or run 'fennec harness list' to see available harnesses.`,
      );
      process.exit(1);
    }

    // Resolve context
    const context =
      options.context !== false ? await resolveContext(options) : null;

    // Generate context file
    let contextFilePath: string | null = null;
    if (context) {
      contextFilePath = generateContextFile(harness, context);
    }

    console.log(
      `Launching ${def.name}${harnessInfo.version ? ` v${harnessInfo.version}` : ""}...`,
    );
    if (context) {
      console.log(`  Workspace: ${context.workspaceId ?? "auto"}`);
      console.log(`  Project: ${context.projectId ?? "auto"}`);
      console.log(`  Thread: ${context.threadId ?? "none"}`);
    }
    console.log("");

    // Build command args
    const args = buildLaunchArgs(harness, contextFilePath);

    // Record start time
    const startTime = Date.now();

    // Spawn with TTY passthrough
    const result = spawnSync(def.command, args, {
      stdio: "inherit",
      env: {
        ...process.env,
        FENNEC_SESSION_ID: randomUUID(),
        ...(context?.workspaceId
          ? { FENNEC_WORKSPACE_ID: context.workspaceId }
          : {}),
        ...(context?.projectId ? { FENNEC_PROJECT_ID: context.projectId } : {}),
        ...(context?.threadId ? { FENNEC_THREAD_ID: context.threadId } : {}),
      },
    });

    const durationMs = Date.now() - startTime;

    // Cleanup context file
    if (contextFilePath) {
      try {
        unlinkSync(contextFilePath);
      } catch {
        // ignore
      }
    }

    // Post-session summary
    console.log(
      `\nSession ended (${Math.round(durationMs / 1000)}s, exit code: ${result.status ?? "unknown"})`,
    );

    // Check for git changes
    try {
      const diffResult = spawnSync("git", ["diff", "--stat"], {
        stdio: "pipe",
        encoding: "utf-8",
      });
      if (diffResult.stdout?.trim()) {
        console.log("\nUncommitted changes detected:");
        console.log(diffResult.stdout);
      }
    } catch {
      // not in a git repo, skip
    }

    process.exit(result.status ?? 0);
  });

// ─── Helpers ──────────────────────────────────────────────────────────────

interface LaunchContext {
  workspaceId?: string;
  projectId?: string;
  threadId?: string;
}

async function resolveContext(options: {
  project?: string;
  thread?: string;
  workspace?: string;
}): Promise<LaunchContext> {
  const context: LaunchContext = {};

  if (options.workspace) context.workspaceId = options.workspace;
  if (options.project) context.projectId = options.project;
  if (options.thread) context.threadId = options.thread;

  // Auto-detect from .fennec config if it exists
  if (!context.workspaceId || !context.projectId) {
    const configPath = join(process.cwd(), ".fennec", "config.json");
    if (existsSync(configPath)) {
      try {
        const config = JSON.parse(readFileSync(configPath, "utf-8"));
        if (!context.workspaceId && config.workspaceId) {
          context.workspaceId = config.workspaceId;
        }
        if (!context.projectId && config.projectId) {
          context.projectId = config.projectId;
        }
      } catch {
        // ignore invalid config
      }
    }
  }

  return context;
}

function generateContextFile(harness: string, context: LaunchContext): string {
  const content = [
    "# Fennec Context",
    "",
    "This session is managed by Fennec, an AI-native development operating system.",
    "",
    context.workspaceId ? `Workspace ID: ${context.workspaceId}` : null,
    context.projectId ? `Project ID: ${context.projectId}` : null,
    context.threadId ? `Thread ID: ${context.threadId}` : null,
    "",
    "## Guidelines",
    "- Commit your work frequently with descriptive messages",
    "- If you encounter issues, describe them clearly in your output",
    "- Use `git status` to check the current state of the repository",
  ]
    .filter((line) => line !== null)
    .join("\n");

  // Claude uses CLAUDE.md, others use a temp file
  const fileName =
    harness === "claude"
      ? join(process.cwd(), ".fennec", "CLAUDE.md")
      : `/tmp/fennec-context-${randomUUID()}.md`;

  // Ensure .fennec directory exists for Claude
  if (harness === "claude") {
    const fennecDir = join(process.cwd(), ".fennec");
    if (!existsSync(fennecDir)) {
      mkdirSync(fennecDir, { recursive: true });
    }
  }

  writeFileSync(fileName, content);
  return fileName;
}

function buildLaunchArgs(
  harness: string,
  contextFilePath: string | null,
): string[] {
  switch (harness) {
    case "claude":
      return []; // Claude reads CLAUDE.md automatically
    case "gemini":
      return contextFilePath ? ["--system-instruction", contextFilePath] : [];
    case "codex":
      return []; // Codex reads context differently
    case "amp":
      return []; // Amp launches interactively
    case "opencode":
      return []; // OpenCode launches interactively
    default:
      return [];
  }
}
