import { eq } from "drizzle-orm";
import { thread } from "@fennec/db";
import type { ISandboxSession } from "@fennec/sandbox";
import type { DB } from "../lib/db";
import {
  gitCommit,
  gitPush,
  gitDiffStat,
  gitSyncUpstream,
  GitConflictError,
  GitOperationError,
} from "./git-operations";
import { generateCommitMessage } from "./commit-message";
import { createPRForThread, getPRForThread } from "./pr-manager";

/**
 * Checkpoint a thread: stage, commit, push, and create/update PR.
 * Called after every agent turn completion.
 */
export async function checkpointThread({
  db,
  threadId,
  sandbox,
  branchName,
  baseBranch,
  installationId,
  repoOwner,
  repoName,
  token,
}: {
  db: DB;
  threadId: string;
  sandbox: ISandboxSession;
  branchName: string;
  baseBranch: string;
  installationId?: number;
  repoOwner?: string;
  repoName?: string;
  token?: string;
}): Promise<void> {
  console.log(`[checkpoint] Starting checkpoint for thread ${threadId}`);

  // 1. Check if there are changes to commit
  const diffStat = await gitDiffStat(sandbox);
  if (diffStat.filesChanged === 0) {
    console.log("[checkpoint] No changes to commit, skipping");
    return;
  }

  // 2. Generate commit message and commit
  const diff = await sandbox.runCommand("git diff", {
    cwd: sandbox.repoDir,
  });
  const commitMessage = await generateCommitMessage(
    diff.stdout,
    "", // context will come from thread title
  );

  try {
    await gitCommit(sandbox, commitMessage);
  } catch (error) {
    console.error("[checkpoint] Commit failed:", error);
    return;
  }

  // 3. Push to remote
  try {
    await gitPush(sandbox, "origin", branchName, token);
  } catch (error) {
    if (error instanceof GitOperationError) {
      // Attempt sync and retry push
      try {
        await gitSyncUpstream(sandbox, baseBranch);
        await gitPush(sandbox, "origin", branchName, token);
      } catch (syncError) {
        if (syncError instanceof GitConflictError) {
          await addSystemMessage(
            db,
            threadId,
            "Merge conflict detected — manual resolution required",
          );
        }
        console.error("[checkpoint] Push failed after sync:", syncError);
        return;
      }
    } else {
      throw error;
    }
  }

  // 4. Update diff stats on thread
  const finalStats = await gitDiffStat(sandbox);
  await db
    .update(thread)
    .set({
      diffFilesChanged: finalStats.filesChanged,
      diffInsertions: finalStats.insertions,
      diffDeletions: finalStats.deletions,
    })
    .where(eq(thread.id, threadId));

  // 5. Create PR if GitHub app is configured
  if (installationId && repoOwner && repoName) {
    const existingPR = await getPRForThread(db, threadId);
    if (!existingPR) {
      await createPRForThread({
        db,
        threadId,
        sandbox,
        installationId,
        repoOwner,
        repoName,
        headBranch: branchName,
        baseBranch,
      });
    }
  }

  console.log(`[checkpoint] Checkpoint complete for thread ${threadId}`);
}

async function addSystemMessage(
  db: DB,
  threadId: string,
  content: string,
): Promise<void> {
  const { threadMessage } = await import("@fennec/db");
  await db.insert(threadMessage).values({
    threadId,
    role: "system",
    content,
    source: "system",
  });
}
