import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ContextChunk, ContextSource, TaskContext } from "../types.js";
import { createChunk } from "./base.js";

const execFileAsync = promisify(execFile);

/**
 * Run a git command in the given directory, returning stdout or null on failure.
 */
async function gitCommand(
  cwd: string,
  args: string[],
): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd,
      timeout: 10_000,
      maxBuffer: 512 * 1024,
    });
    return stdout.trim();
  } catch {
    return null;
  }
}

/**
 * Git source -- provides recent history, blame for scoped files, and recent diffs.
 */
export function createGitSource(): ContextSource {
  return {
    name: "git",

    async gather(task: TaskContext): Promise<ContextChunk[]> {
      const chunks: ContextChunk[] = [];
      const cwd = task.projectPath;

      // 1. Recent commit history
      const log = await gitCommand(cwd, [
        "log",
        "--oneline",
        "-20",
        "--no-decorate",
      ]);
      if (log) {
        chunks.push(
          createChunk("git", `# Recent Git History (last 20 commits)\n\n\`\`\`\n${log}\n\`\`\``, {
            type: "log",
          }),
        );
      }

      // 2. Recent diff (last 5 commits)
      const diff = await gitCommand(cwd, [
        "diff",
        "HEAD~5",
        "--stat",
      ]);
      if (diff) {
        chunks.push(
          createChunk("git", `# Recent Changes (last 5 commits, stat)\n\n\`\`\`\n${diff}\n\`\`\``, {
            type: "diff-stat",
          }),
        );
      }

      // 3. File-specific history for scoped files
      if (task.fileScope && task.fileScope.length > 0) {
        for (const filePath of task.fileScope.slice(0, 5)) {
          // File history
          const fileLog = await gitCommand(cwd, [
            "log",
            "--oneline",
            "-10",
            "--",
            filePath,
          ]);
          if (fileLog) {
            chunks.push(
              createChunk(
                "git",
                `# Git History: ${filePath}\n\n\`\`\`\n${fileLog}\n\`\`\``,
                { type: "file-log", path: filePath },
              ),
            );
          }

          // Git blame (abbreviated)
          const blame = await gitCommand(cwd, [
            "blame",
            "--line-porcelain",
            "-L",
            "1,50",
            filePath,
          ]);
          if (blame) {
            // Extract just the summary lines from porcelain format
            const summaryLines = blame
              .split("\n")
              .filter((line) => line.startsWith("summary "))
              .map((line) => line.replace("summary ", ""))
              .filter((val, idx, arr) => arr.indexOf(val) === idx) // dedupe
              .slice(0, 10);
            if (summaryLines.length > 0) {
              chunks.push(
                createChunk(
                  "git",
                  `# Recent Authors & Commits: ${filePath}\n\n${summaryLines.map((s) => `- ${s}`).join("\n")}`,
                  { type: "blame-summary", path: filePath },
                ),
              );
            }
          }
        }
      }

      // 4. Current branch name
      const branch = await gitCommand(cwd, [
        "rev-parse",
        "--abbrev-ref",
        "HEAD",
      ]);
      if (branch) {
        chunks.push(
          createChunk("git", `Current branch: ${branch}`, {
            type: "branch",
          }),
        );
      }

      return chunks;
    },
  };
}
