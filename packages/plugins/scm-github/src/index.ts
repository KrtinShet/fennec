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

const execFileAsync = promisify(execFile);

export const manifest: PluginManifest = {
  name: "github",
  slot: "scm",
  version: "0.1.0",
};

async function git(
  cwd: string,
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  try {
    return await execFileAsync("git", args, { cwd });
  } catch (err: unknown) {
    const e = err as Error & { stderr?: string };
    throw new Error(
      `git ${args.join(" ")} failed: ${e.stderr?.trim() ?? e.message}`,
    );
  }
}

async function gh(
  cwd: string,
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  try {
    return await execFileAsync("gh", args, { cwd, timeout: 30_000 });
  } catch (err: unknown) {
    const e = err as Error & { stderr?: string; code?: number };
    const msg = e.stderr?.trim() ?? e.message;

    if (msg.includes("rate limit") || msg.includes("API rate")) {
      throw new Error(`GitHub API rate limited: ${msg}`);
    }
    if (
      msg.includes("authentication") ||
      msg.includes("auth") ||
      msg.includes("401")
    ) {
      throw new Error(
        `GitHub authentication failed. Run 'gh auth login' to authenticate: ${msg}`,
      );
    }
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

function createGitHubPlugin(_config: unknown): ScmPlugin {
  return {
    async createBranch(repo: RepoRef, name: string): Promise<void> {
      // Push the local branch to origin
      await git(repo.path, ["push", "origin", `HEAD:refs/heads/${name}`]);
    },

    async createPR(repo: RepoRef, pr: PRConfig): Promise<PRHandle> {
      const { stdout } = await gh(repo.path, [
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
        "--json",
        "number,url",
      ]);

      const result = JSON.parse(stdout) as { number: number; url: string };

      return {
        id: result.number,
        url: result.url,
        owner: repo.owner,
        repo: repo.repo,
      };
    },

    async getPRStatus(pr: PRHandle): Promise<PRStatus> {
      const { stdout } = await gh(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)}`,
        "--jq",
        ".state",
      ]);

      const apiState = stdout.trim().toUpperCase();

      // Also fetch reviews
      const { stdout: reviewsRaw } = await gh(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)}/reviews`,
        "--jq",
        "[.[] | {state: .state}]",
      ]);

      const reviews = JSON.parse(reviewsRaw || "[]") as Array<{
        state: string;
      }>;

      // Map "OPEN" from REST API to "OPEN" for our mapper (REST uses lowercase)
      const normalizedState =
        apiState === "OPEN" ? "OPEN" : apiState === "CLOSED" ? "CLOSED" : apiState;

      // Check if merged via merge_commit
      if (normalizedState === "CLOSED") {
        const { stdout: mergedRaw } = await gh(".", [
          "api",
          `repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)}`,
          "--jq",
          ".merged",
        ]);
        if (mergedRaw.trim() === "true") {
          return "merged";
        }
      }

      return mapPRState(normalizedState, reviews);
    },

    async getCIStatus(pr: PRHandle): Promise<CIStatus> {
      const { stdout } = await gh(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/commits/$(gh api repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)} --jq .head.sha)/check-runs`,
        "--jq",
        ".check_runs",
      ]);

      // Fallback: use pr checks JSON
      let jobs: CIJob[] = [];
      try {
        const { stdout: checksRaw } = await gh(".", [
          "pr",
          "checks",
          String(pr.id),
          "--repo",
          `${pr.owner}/${pr.repo}`,
          "--json",
          "name,state,completedAt,detailsUrl,event,headSha,link,startedAt,status,workflow,bucket",
        ]);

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
          return { state: "unknown", jobs: [] };
        }
      }

      const state = deriveOverallState(jobs);
      return { state, jobs };
    },

    async getCILogs(pr: PRHandle, jobId: string): Promise<string> {
      try {
        // List runs for the PR's head branch, then get logs for the failed job
        const { stdout } = await gh(".", [
          "run",
          "view",
          jobId,
          "--repo",
          `${pr.owner}/${pr.repo}`,
          "--log-failed",
        ]);
        return stdout;
      } catch (err: unknown) {
        const msg = (err as Error).message;
        // If --log-failed yields nothing, try full log
        if (msg.includes("no failed jobs")) {
          const { stdout } = await gh(".", [
            "run",
            "view",
            jobId,
            "--repo",
            `${pr.owner}/${pr.repo}`,
            "--log",
          ]);
          return stdout;
        }
        throw err;
      }
    },

    async getReviewComments(pr: PRHandle): Promise<ReviewComment[]> {
      // Fetch both review comments (on diffs) and issue comments
      const { stdout: reviewCommentsRaw } = await gh(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/pulls/${String(pr.id)}/comments`,
        "--jq",
        "[.[] | {id: .id, author: .user.login, body: .body, path: .path, line: .line, createdAt: .created_at}]",
      ]);

      const { stdout: issueCommentsRaw } = await gh(".", [
        "api",
        `repos/${pr.owner}/${pr.repo}/issues/${String(pr.id)}/comments`,
        "--jq",
        "[.[] | {id: .id, author: .user.login, body: .body, path: null, line: null, createdAt: .created_at}]",
      ]);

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
