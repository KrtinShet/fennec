import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function cloneOrCheckout({
  repoUrl,
  branch,
  targetDir,
}: {
  repoUrl: string;
  branch: string;
  targetDir: string;
}): void {
  if (fs.existsSync(path.join(targetDir, ".git"))) {
    // Repo exists — fetch and checkout
    console.log(`  Fetching latest from origin...`);
    execFileSync("git", ["fetch", "origin"], { cwd: targetDir, stdio: "pipe" });
    execFileSync("git", ["checkout", branch], {
      cwd: targetDir,
      stdio: "pipe",
    });
    execFileSync("git", ["pull", "origin", branch, "--ff-only"], {
      cwd: targetDir,
      stdio: "pipe",
    });
  } else {
    // Clone fresh
    console.log(`  Cloning ${repoUrl}...`);
    fs.mkdirSync(targetDir, { recursive: true });
    execFileSync("git", ["clone", "--branch", branch, repoUrl, targetDir], {
      stdio: "pipe",
    });
  }
}

export function getHeadCommit(repoDir: string): string {
  return execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: repoDir,
    encoding: "utf-8",
  }).trim();
}

export function getUncommittedChanges(repoDir: string): string[] {
  const output = execFileSync("git", ["status", "--porcelain"], {
    cwd: repoDir,
    encoding: "utf-8",
  }).trim();
  if (!output) return [];
  return output.split("\n");
}

export function commitAll(repoDir: string, message: string): void {
  execFileSync("git", ["add", "-A"], { cwd: repoDir, stdio: "pipe" });
  execFileSync("git", ["commit", "-m", message], {
    cwd: repoDir,
    stdio: "pipe",
  });
}

export function pushBranch(repoDir: string, branch: string): void {
  execFileSync("git", ["push", "origin", branch], {
    cwd: repoDir,
    stdio: "pipe",
  });
}

export function getCommitsAhead(repoDir: string, sinceCommit: string): number {
  try {
    const output = execFileSync(
      "git",
      ["rev-list", "--count", `${sinceCommit}..HEAD`],
      { cwd: repoDir, encoding: "utf-8" },
    ).trim();
    return parseInt(output, 10) || 0;
  } catch {
    return 0;
  }
}
