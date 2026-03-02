import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type {
  CIJob,
  CIStatus,
  PRConfig,
  PRHandle,
  PRStatus,
  PluginManifest,
  PluginModule,
  RepoRef,
  ReviewComment,
  ScmPlugin,
} from "@fennec/core";
import { type PluginLogger, noopLogger } from "@fennec/shared";

const execFileAsync = promisify(execFile);

// Re-export logger type for consumers
export type { PluginLogger } from "@fennec/shared";

export interface GitHubPluginConfig {
  /** Optional structured logger. Defaults to noop (silent). */
  log?: PluginLogger;
}

export const manifest: PluginManifest = {
  name: "github",
  slot: "scm",
  version: "0.1.0",
};

async function gitCmd(
  cwd: string,
  args: string[],
  log: PluginLogger,
): Promise<{ stdout: string; stderr: string }> {
  log.debug({ cwd, command: "git", args }, "executing git command");
  try {
    return await execFileAsync("git", args, { cwd });
  } catch (err: unknown) {
    const e = err as Error & { stderr?: string };
    const errorMsg = `git ${args.join(" ")} failed: ${e.stderr?.trim() ?? e.message}`;
    log.error({ cwd, args, error: e.stderr?.trim() ?? e.message }, "git command failed");
    throw new Error(errorMsg);
  }
}

async function ghCmd(
  cwd: string,
  args: string[],
  log: PluginLogger,
): Promise<{ stdout: string; stderr: string }> {
  log.debug({ cwd, command: "gh", args }, "executing gh CLI command");
  try {
    return await execFileAsync("gh", args, { cwd, timeout: 30_000 });
  } catch (err: unknown) {
    const e = err as Error & { stderr?: string; code?: number };
    const msg = e.stderr?.trim() ?? e.message;

    if (msg.includes("rate limit") || msg.includes("API rate")) {
      log.error({ args, error: msg }, "GitHub API rate limited");
      throw new Error(`GitHub API rate limited: ${msg}`);
    }
    if (
      msg.includes("authentication") ||
      msg.includes("auth") ||
      msg.includes("401")
    ) {
      log.error({ args, error: msg }, "GitHub authentication failed");
      throw new Error(
        `GitHub authentication failed. Run 'gh auth login' to authenticate: ${msg}`,
      );
    }
    log.error({ args, error: msg }, "gh command failed");
    throw new Error(`gh ${args.join(" ")} failed: ${msg}`);
  }
}

function mapPRState(
  state: string,
  reviews: Array<{ state: string }>,
): PRStatus {
  if (state === "MERGED") return "merged";
  if (state === "CLOSED") return "closed";
  // Check reviews for approval or change requests
  const hasApproval = reviews.some((r) => r.state === "APPROVED");
  const hasChangesRequested = reviews.some(
    (r) => r.state === "CHANGES_REQUESTED",
  );
  if (hasChangesRequested) return "changes_requested";
  if (hasApproval) return "approved";
  return "open";
}

function createGitHubPlugin(config: unknown): ScmPlugin {
  const opts = (config ?? {}) as GitHubPluginConfig;
  const log = opts.log ?? noopLogger;

  return {
    async createBranch(repo: RepoRef, name: string): Promise<void> {
      log.info({ owner: repo.owner, repo: repo.repo, branch: name }, "creating remote branch");
      // Push the local branch to origin
      await gitCmd(repo.path, ["push", "origin", `HEAD:refs/heads/${name}`], log);
      log.info({ branch: name }, "remote branch created");
    },

    async createPR(repo: RepoRef, pr: PRConfig): Promise<PRHandle> {
      log.info(
        { owner: repo.owner, repo: repo.repo, head: pr.head, base: pr.base, title: pr.title },
        "creating pull request",
      );

      // gh pr create outputs the PR URL on stdout (no --json support)
      const { stdout } = await ghCmd(repo.path, [
        "pr",
        "create",
        "--title",
        pr.title,
        "--body",
        pr.body,
        "--head",
        pr.head,
        "--base",
        pr.base,
      ], log);

      const url = stdout.trim();
      // Extract PR number from URL: https://github.com/owner/repo/pull/123
      const prNumberMatch = url.match(/\/pull\/(\d+)/);
      const prNumber = prNumberMatch ? parseInt(prNumberMatch[1]!, 10) : 0;

      log.info(
        { owner: repo.owner, repo: repo.repo, prNumber, url },
        "pull request created",
      );

      return {
        id: prNumber,
        url,
        owner: repo.owner,
        repo: repo.repo,
      };
    },

    async getPRStatus(pr: PRHandle): Promise<PRStatus> {
      log.debug({ owner: pr.owner, repo: pr.repo, prNumber: pr.id }, "fetching PR status");

      const { stdout } = await ghCmd(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)}`,
        "--jq",
        ".state",
      ], log);

      const apiState = stdout.trim().toUpperCase();

      // Also fetch reviews
      const { stdout: reviewsRaw } = await ghCmd(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)}/reviews`,
        "--jq",
        "[.[] | {state: .state}]",
      ], log);

      const reviews = JSON.parse(reviewsRaw || "[]") as Array<{
        state: string;
      }>;

      // Map "OPEN" from REST API to "OPEN" for our mapper (REST uses lowercase)
      const normalizedState =
        apiState === "OPEN" ? "OPEN" : apiState === "CLOSED" ? "CLOSED" : apiState;

      // Check if merged via merge_commit
      if (normalizedState === "CLOSED") {
        const { stdout: mergedRaw } = await ghCmd(".", [
          "api",
          `repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)}`,
          "--jq",
          ".merged",
        ], log);
        if (mergedRaw.trim() === "true") {
          log.debug({ prNumber: pr.id, status: "merged" }, "PR status resolved");
          return "merged";
        }
      }

      const status = mapPRState(normalizedState, reviews);
      log.debug({ prNumber: pr.id, status, apiState: normalizedState, reviewCount: reviews.length }, "PR status resolved");
      return status;
    },

    async getCIStatus(pr: PRHandle): Promise<CIStatus> {
      log.debug({ owner: pr.owner, repo: pr.repo, prNumber: pr.id }, "fetching CI status");

      const { stdout } = await ghCmd(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/commits/$(gh api repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)} --jq .head.sha)/check-runs`,
        "--jq",
        ".check_runs",
      ], log);

      // Fallback: use pr checks JSON
      let jobs: CIJob[] = [];
      try {
        const { stdout: checksRaw } = await ghCmd(".", [
          "pr",
          "checks",
          String(pr.id),
          "--repo",
          `${pr.owner}/${pr.repo}`,
          "--json",
          "name,state,completedAt,detailsUrl,event,headSha,link,startedAt,status,workflow,bucket",
        ], log);

        const checks = JSON.parse(checksRaw || "[]") as Array<{
          name: string;
          status: string;
          bucket: string;
          event: string;
        }>;

        jobs = checks.map((c, i) => ({
          id: String(i),
          name: c.name,
          status: mapCheckStatus(c.status),
          conclusion: mapCheckConclusion(c.bucket),
        }));
      } catch {
        // If pr checks fails, try to parse from the API call above
        try {
          const checkRuns = JSON.parse(stdout || "[]") as Array<{
            id: number;
            name: string;
            status: string;
            conclusion: string | null;
          }>;

          jobs = checkRuns.map((c) => ({
            id: String(c.id),
            name: c.name,
            status: mapCheckStatus(c.status),
            conclusion: mapCheckConclusion(c.conclusion),
          }));
        } catch {
          log.warn({ prNumber: pr.id }, "failed to parse CI status from both methods");
          return { state: "unknown", jobs: [] };
        }
      }

      const state = deriveOverallState(jobs);
      log.info({ prNumber: pr.id, ciState: state, jobCount: jobs.length }, "CI status resolved");
      return { state, jobs };
    },

    async getCILogs(pr: PRHandle, jobId: string): Promise<string> {
      log.debug({ owner: pr.owner, repo: pr.repo, prNumber: pr.id, jobId }, "fetching CI logs");
      try {
        // List runs for the PR's head branch, then get logs for the failed job
        const { stdout } = await ghCmd(".", [
          "run",
          "view",
          jobId,
          "--repo",
          `${pr.owner}/${pr.repo}`,
          "--log-failed",
        ], log);
        log.debug({ jobId, logLength: stdout.length }, "CI failed logs retrieved");
        return stdout;
      } catch (err: unknown) {
        const msg = (err as Error).message;
        // If --log-failed yields nothing, try full log
        if (msg.includes("no failed jobs")) {
          log.debug({ jobId }, "no failed jobs, fetching full log");
          const { stdout } = await ghCmd(".", [
            "run",
            "view",
            jobId,
            "--repo",
            `${pr.owner}/${pr.repo}`,
            "--log",
          ], log);
          log.debug({ jobId, logLength: stdout.length }, "CI full logs retrieved");
          return stdout;
        }
        throw err;
      }
    },

    async getReviewComments(pr: PRHandle): Promise<ReviewComment[]> {
      log.debug({ owner: pr.owner, repo: pr.repo, prNumber: pr.id }, "fetching review comments");

      // Fetch both review comments (on diffs) and issue comments
      const { stdout: reviewCommentsRaw } = await ghCmd(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)}/comments`,
        "--jq",
        "[.[] | {id: .id, author: .user.login, body: .body, path: .path, line: .line, createdAt: .created_at}]",
      ], log);

      const { stdout: issueCommentsRaw } = await ghCmd(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/issues/${String(pr.id)}/comments`,
        "--jq",
        "[.[] | {id: .id, author: .user.login, body: .body, path: null, line: null, createdAt: .created_at}]",
      ], log);

      const reviewComments = JSON.parse(reviewCommentsRaw || "[]") as Array<{
        id: number;
        author: string;
        body: string;
        path: string | null;
        line: number | null;
        createdAt: string;
      }>;

      const issueComments = JSON.parse(issueCommentsRaw || "[]") as Array<{
        id: number;
        author: string;
        body: string;
        path: null;
        line: null;
        createdAt: string;
      }>;

      const all = [...reviewComments, ...issueComments];

      log.info(
        { prNumber: pr.id, reviewCommentCount: reviewComments.length, issueCommentCount: issueComments.length, totalComments: all.length },
        "review comments fetched",
      );

      return all.map((c) => ({
        id: c.id,
        author: c.author,
        body: c.body,
        path: c.path ?? undefined,
        line: c.line ?? undefined,
        createdAt: c.createdAt,
      }));
    },
  };
}

function mapCheckStatus(
  status: string,
): "queued" | "in_progress" | "completed" {
  switch (status.toLowerCase()) {
    case "queued":
    case "waiting":
    case "pending":
      return "queued";
    case "in_progress":
      return "in_progress";
    default:
      return "completed";
  }
}

function mapCheckConclusion(
  conclusion: string | null,
): "success" | "failure" | "cancelled" | "skipped" | null {
  if (!conclusion) return null;
  switch (conclusion.toLowerCase()) {
    case "success":
    case "pass":
      return "success";
    case "failure":
    case "fail":
      return "failure";
    case "cancelled":
      return "cancelled";
    case "skipped":
    case "neutral":
      return "skipped";
    default:
      return null;
  }
}

function deriveOverallState(
  jobs: CIJob[],
): "pending" | "passing" | "failing" | "unknown" {
  if (jobs.length === 0) return "unknown";
  if (jobs.some((j) => j.conclusion === "failure")) return "failing";
  if (jobs.every((j) => j.conclusion === "success" || j.conclusion === "skipped"))
    return "passing";
  if (jobs.some((j) => j.status === "queued" || j.status === "in_progress"))
    return "pending";
  return "unknown";
}

const plugin: PluginModule<ScmPlugin> = {
  manifest,
  create: createGitHubPlugin,
};

export default plugin;
export { createGitHubPlugin as create };
