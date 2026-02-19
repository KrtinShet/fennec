import { eq, and, sql } from "drizzle-orm";
import {
  thread,
  repository,
  githubPr,
  workspaceMember,
  account,
} from "@fennec/db";
import type { DB } from "./db";

// ─── API Server Client for Installation Tokens ──────────────────────────

const API_URL = process.env.API_URL ?? "http://localhost:8889/api";
const DAEMON_SECRET = process.env.DAEMON_SECRET ?? "";

/**
 * Fetch a GitHub installation token from the API server.
 * The API server has the Octokit dependency; the execution engine avoids it.
 */
async function getInstallationTokenFromApi(
  installationId: number,
): Promise<string | undefined> {
  try {
    const response = await fetch(
      `${API_URL}/github/installation-token/${installationId}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Daemon-Token": DAEMON_SECRET,
        },
      },
    );
    if (!response.ok) return undefined;
    const data = (await response.json()) as { data?: { token?: string } };
    return data.data?.token;
  } catch {
    return undefined;
  }
}

/**
 * Resolve repository credentials for a thread's project.
 * Returns { repositoryUrl, branch, githubToken } or empty values if unavailable.
 */
export async function resolveRepoCredentials(
  db: DB,
  threadRow: typeof thread.$inferSelect,
): Promise<{
  repositoryUrl?: string;
  branch?: string;
  githubToken?: string;
}> {
  const projectId = threadRow.projectId;
  if (!projectId) return {};

  // Get the first repository linked to the project
  const [repo] = await db
    .select()
    .from(repository)
    .where(eq(repository.projectId, projectId))
    .limit(1);

  if (!repo) return {};

  const repoFullName = repo.owner ? `${repo.owner}/${repo.name}` : repo.name;

  // Try to find a GitHub installation ID from a PR linked to this repo
  let githubToken: string | undefined;
  const [prRow] = await db
    .select({ installationId: githubPr.installationId })
    .from(githubPr)
    .where(eq(githubPr.repoFullName, repoFullName))
    .limit(1);

  if (prRow?.installationId) {
    try {
      githubToken = await getInstallationTokenFromApi(prRow.installationId);
    } catch (err) {
      console.warn(
        `Failed to get installation token for ${repoFullName}:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  // Fallback: use workspace member's GitHub OAuth token
  if (!githubToken && threadRow.workspaceId) {
    const [member] = await db
      .select({ userId: workspaceMember.userId, role: workspaceMember.role })
      .from(workspaceMember)
      .where(eq(workspaceMember.workspaceId, threadRow.workspaceId))
      .orderBy(
        sql`CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END`,
      )
      .limit(1);

    if (member) {
      const [ghAccount] = await db
        .select({ accessToken: account.accessToken })
        .from(account)
        .where(
          and(
            eq(account.userId, member.userId),
            eq(account.providerId, "github"),
          ),
        )
        .limit(1);

      if (ghAccount?.accessToken) {
        githubToken = ghAccount.accessToken;
      }
    }
  }

  // Final fallback: GITHUB_TOKEN env var (for local dev / CI)
  if (!githubToken && process.env.GITHUB_TOKEN) {
    githubToken = process.env.GITHUB_TOKEN;
  }

  return {
    repositoryUrl: repo.url,
    branch: repo.defaultBranch ?? undefined,
    githubToken,
  };
}
