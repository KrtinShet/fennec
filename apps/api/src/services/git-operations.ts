import type { ISandboxSession, CommandResult } from "@fennec/sandbox";

const GIT_USER_NAME = "Fennec Bot";
const GIT_USER_EMAIL = "bot@fennec.dev";
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

// ─── Core Git Operations ────────────────────────────────────────────────────

export async function gitClone(
  sandbox: ISandboxSession,
  repoUrl: string,
  options?: { branch?: string; token?: string },
): Promise<CommandResult> {
  const authedUrl = options?.token
    ? repoUrl.replace("https://", `https://x-access-token:${options.token}@`)
    : repoUrl;

  const args = ["git", "clone", "--filter=blob:none", "--depth=1"];
  if (options?.branch) {
    args.push("--branch", options.branch);
  }
  args.push(authedUrl, sandbox.repoDir);

  const result = await retryTransient(() =>
    sandbox.runCommand(args.join(" "), { timeoutMs: 120_000 }),
  );

  if (result.exitCode !== 0) {
    throw new GitOperationError("clone", result);
  }

  // Configure git identity
  await sandbox.runCommand(
    `git config user.name "${GIT_USER_NAME}" && git config user.email "${GIT_USER_EMAIL}"`,
    { cwd: sandbox.repoDir },
  );

  return result;
}

export async function gitCreateBranch(
  sandbox: ISandboxSession,
  branchName: string,
): Promise<CommandResult> {
  const result = await sandbox.runCommand(`git checkout -b ${branchName}`, {
    cwd: sandbox.repoDir,
  });

  if (result.exitCode !== 0) {
    throw new GitOperationError("create-branch", result);
  }

  console.log(`[git] Created branch: ${branchName}`);
  return result;
}

export async function gitCommit(
  sandbox: ISandboxSession,
  message: string,
): Promise<CommandResult> {
  // Stage all changes
  await sandbox.runCommand("git add -A", { cwd: sandbox.repoDir });

  // Check if there's anything to commit
  const status = await sandbox.runCommand("git diff --cached --quiet", {
    cwd: sandbox.repoDir,
  });
  if (status.exitCode === 0) {
    // Nothing to commit
    return { exitCode: 0, stdout: "Nothing to commit", stderr: "" };
  }

  // Escape message for shell
  const escapedMessage = message.replace(/'/g, "'\\''");
  const result = await sandbox.runCommand(`git commit -m '${escapedMessage}'`, {
    cwd: sandbox.repoDir,
  });

  if (result.exitCode !== 0) {
    throw new GitOperationError("commit", result);
  }

  console.log(`[git] Committed: ${message.slice(0, 72)}`);
  return result;
}

export async function gitPush(
  sandbox: ISandboxSession,
  remote: string,
  branch: string,
  token?: string,
): Promise<CommandResult> {
  // Set credentials if provided
  if (token) {
    await sandbox.runCommand(
      `git remote set-url ${remote} $(git remote get-url ${remote} | sed 's|https://.*@|https://x-access-token:${token}@|; s|https://github|https://x-access-token:${token}@github|')`,
      { cwd: sandbox.repoDir },
    );
  }

  const result = await retryTransient(() =>
    sandbox.runCommand(`git push -u ${remote} ${branch}`, {
      cwd: sandbox.repoDir,
      timeoutMs: 60_000,
    }),
  );

  if (result.exitCode !== 0) {
    throw new GitOperationError("push", result);
  }

  console.log(`[git] Pushed ${branch} to ${remote}`);
  return result;
}

export async function gitDiff(sandbox: ISandboxSession): Promise<string> {
  const result = await sandbox.runCommand("git diff", { cwd: sandbox.repoDir });
  return result.stdout;
}

export async function gitDiffStat(
  sandbox: ISandboxSession,
): Promise<{ filesChanged: number; insertions: number; deletions: number }> {
  const result = await sandbox.runCommand("git diff --stat", {
    cwd: sandbox.repoDir,
  });

  const lastLine = result.stdout.trim().split("\n").pop() ?? "";
  const filesMatch = lastLine.match(/(\d+) files? changed/);
  const insertionsMatch = lastLine.match(/(\d+) insertions?\(\+\)/);
  const deletionsMatch = lastLine.match(/(\d+) deletions?\(-\)/);

  return {
    filesChanged: filesMatch ? parseInt(filesMatch[1], 10) : 0,
    insertions: insertionsMatch ? parseInt(insertionsMatch[1], 10) : 0,
    deletions: deletionsMatch ? parseInt(deletionsMatch[1], 10) : 0,
  };
}

// ─── Upstream Sync ──────────────────────────────────────────────────────────

export async function gitSyncUpstream(
  sandbox: ISandboxSession,
  baseBranch: string,
): Promise<CommandResult> {
  console.log(`[git] Syncing with upstream ${baseBranch}...`);

  const fetchResult = await retryTransient(() =>
    sandbox.runCommand(`git fetch origin ${baseBranch}`, {
      cwd: sandbox.repoDir,
      timeoutMs: 60_000,
    }),
  );

  if (fetchResult.exitCode !== 0) {
    throw new GitOperationError("fetch", fetchResult);
  }

  const rebaseResult = await sandbox.runCommand(
    `git rebase origin/${baseBranch}`,
    { cwd: sandbox.repoDir },
  );

  if (rebaseResult.exitCode !== 0) {
    console.warn(`[git] Rebase conflict detected, aborting rebase`);
    await sandbox.runCommand("git rebase --abort", { cwd: sandbox.repoDir });
    throw new GitConflictError(baseBranch, rebaseResult);
  }

  console.log(`[git] Successfully synced with ${baseBranch}`);
  return rebaseResult;
}

// ─── Retry Logic ────────────────────────────────────────────────────────────

async function retryTransient(
  fn: () => Promise<CommandResult>,
): Promise<CommandResult> {
  let lastResult: CommandResult | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    lastResult = await fn();

    if (lastResult.exitCode === 0) return lastResult;

    // Don't retry auth errors or conflicts
    if (isPermError(lastResult.stderr)) break;

    if (attempt < MAX_RETRIES - 1) {
      const delay = BASE_DELAY_MS * Math.pow(2, attempt);
      console.log(`[git] Retry ${attempt + 1}/${MAX_RETRIES} after ${delay}ms`);
      await sleep(delay);
    }
  }

  return lastResult!;
}

function isPermError(stderr: string): boolean {
  return (
    stderr.includes("Authentication failed") ||
    stderr.includes("Permission denied") ||
    stderr.includes("could not read Username") ||
    stderr.includes("CONFLICT")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Error Classes ──────────────────────────────────────────────────────────

export class GitOperationError extends Error {
  constructor(
    public readonly operation: string,
    public readonly result: CommandResult,
  ) {
    super(
      `Git ${operation} failed (exit ${result.exitCode}): ${result.stderr.slice(0, 200)}`,
    );
    this.name = "GitOperationError";
  }
}

export class GitConflictError extends Error {
  constructor(
    public readonly baseBranch: string,
    public readonly result: CommandResult,
  ) {
    super(`Merge conflict during rebase onto ${baseBranch}`);
    this.name = "GitConflictError";
  }
}
