import { eq } from "drizzle-orm";
import { githubPr, thread, threadMessage, task, sprint } from "@fennec/db";
import { getInstallationOctokit } from "./github";
import { generatePRTitle, generatePRBody } from "./pr-content";
import { gitDiff } from "./git-operations";
import type { DB } from "../lib/db";
import type { ISandboxSession } from "@fennec/sandbox";

/**
 * Create a draft PR for a thread. Uses the thread's messages as context
 * and the sandbox's git diff for content generation.
 */
export async function createPRForThread({
  db,
  threadId,
  sandbox,
  installationId,
  repoOwner,
  repoName,
  headBranch,
  baseBranch,
}: {
  db: DB;
  threadId: string;
  sandbox: ISandboxSession;
  installationId: number;
  repoOwner: string;
  repoName: string;
  headBranch: string;
  baseBranch: string;
}): Promise<{ prNumber: number; htmlUrl: string } | null> {
  try {
    // Get thread info and messages for context
    const [threadRow] = await db
      .select()
      .from(thread)
      .where(eq(thread.id, threadId))
      .limit(1);

    if (!threadRow) {
      console.error(`[pr-manager] Thread ${threadId} not found`);
      return null;
    }

    const messages = await db
      .select({ role: threadMessage.role, content: threadMessage.content })
      .from(threadMessage)
      .where(eq(threadMessage.threadId, threadId));

    // Get sprint context if any
    let sprintInfo:
      | { name: string; goal: string | null; taskCount: number }
      | undefined;
    const threadTasks = await db
      .select()
      .from(task)
      .where(eq(task.threadId, threadId));
    const sprintIds = [
      ...new Set(threadTasks.filter((t) => t.sprintId).map((t) => t.sprintId!)),
    ];
    if (sprintIds.length > 0) {
      const [sprintRow] = await db
        .select()
        .from(sprint)
        .where(eq(sprint.id, sprintIds[0]!))
        .limit(1);
      if (sprintRow) {
        sprintInfo = {
          name: sprintRow.name,
          goal: sprintRow.goal,
          taskCount: threadTasks.filter((t) => t.sprintId === sprintRow.id)
            .length,
        };
      }
    }

    // Generate PR content
    const diff = await gitDiff(sandbox);
    const title = await generatePRTitle(
      diff,
      threadRow.title ?? "",
      sprintInfo?.name,
    );
    const body = await generatePRBody(diff, messages, threadId, sprintInfo);

    // Create PR via GitHub API
    const octokit = await getInstallationOctokit(installationId);
    const { data: pr } = await octokit.pulls.create({
      owner: repoOwner,
      repo: repoName,
      title,
      body,
      head: headBranch,
      base: baseBranch,
      draft: true,
    });

    // Store in github_pr table
    await db
      .insert(githubPr)
      .values({
        threadId,
        prNumber: pr.number,
        title: pr.title,
        body: pr.body,
        state: "open",
        headBranch,
        baseBranch,
        htmlUrl: pr.html_url,
        draft: pr.draft ?? true,
        installationId,
        repoFullName: `${repoOwner}/${repoName}`,
      })
      .onConflictDoNothing();

    console.log(`[pr-manager] Created draft PR #${pr.number}: ${pr.html_url}`);

    return { prNumber: pr.number, htmlUrl: pr.html_url };
  } catch (error) {
    console.error(
      `[pr-manager] Failed to create PR for thread ${threadId}:`,
      error,
    );
    return null;
  }
}

/**
 * Get the PR associated with a thread, if any.
 */
export async function getPRForThread(
  db: DB,
  threadId: string,
): Promise<typeof githubPr.$inferSelect | null> {
  const [row] = await db
    .select()
    .from(githubPr)
    .where(eq(githubPr.threadId, threadId))
    .limit(1);
  return row ?? null;
}
