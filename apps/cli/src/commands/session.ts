import { Command } from "commander";
import { ApiClient } from "../lib/client.js";
import { loadConfig } from "../lib/config.js";
import {
  cloneOrCheckout,
  getHeadCommit,
  getUncommittedChanges,
  commitAll,
  pushBranch,
  getCommitsAhead,
} from "../lib/git.js";
import {
  messagesToJsonl,
  writeTranscript,
  readTranscript,
  getNewEntries,
  computeProjectHash,
} from "../lib/transcript.js";
import {
  loadManifest,
  saveManifest,
  getRepoDir,
  detectManifestFromCwd,
  type SessionManifest,
} from "../lib/manifest.js";
import {
  printError,
  printSuccess,
  bold,
  dim,
  colorStatus,
  shortId,
  relativeTime,
} from "../lib/format.js";
import path from "node:path";
import os from "node:os";
import readline from "node:readline";

export const sessionCommand = new Command("session").description(
  "Manage local coding sessions",
);

// ─── Pull ────────────────────────────────────────────────────────────────

sessionCommand
  .command("pull")
  .description("Pull a thread for local editing")
  .argument("<thread-id>", "Thread ID to pull")
  .action(async (threadId: string) => {
    const client = new ApiClient();

    // Step 1: Validate thread access
    console.log(bold("Pulling session..."));

    let threadData: {
      id: string;
      title?: string | null;
      status?: string | null;
      sessionId?: string | null;
      repository?: string | null;
      branch?: string | null;
    };
    try {
      threadData = await client.get(`/threads/${threadId}`);
    } catch (err) {
      printError(`Cannot access thread: ${(err as Error).message}`);
      process.exit(1);
    }

    // Check for existing manifest
    const existing = loadManifest(threadId);
    if (existing && !existing.ended) {
      printError(
        `Thread ${shortId(threadId)} already has an active session. Use 'fennec session push' or 'fennec session end' first.`,
      );
      process.exit(1);
    }

    const status = (threadData as Record<string, unknown>).status as string;
    if (status === "working" || status === "booting") {
      printError(`Cannot pull: thread is currently ${status}`);
      process.exit(1);
    }

    console.log(
      `  Thread: ${(threadData as Record<string, unknown>).title ?? "Untitled"}`,
    );
    console.log(`  Status: ${colorStatus(status ?? "idle")}`);

    const confirmed = await promptYesNo("Proceed with pull?");
    if (!confirmed) {
      console.log("Aborted.");
      return;
    }

    // Step 2: Acquire lock
    console.log(dim("  Acquiring lock..."));
    let lockData: { lockId: string; lockedAt: string; expiresAt: string };
    try {
      lockData = await client.post(`/threads/${threadId}/lock`);
      console.log(
        `  Lock acquired (expires ${relativeTime(lockData.expiresAt)})`,
      );
    } catch (err) {
      printError(`Failed to acquire lock: ${(err as Error).message}`);
      process.exit(1);
    }

    try {
      // Step 3: Fetch session data
      console.log(dim("  Fetching session data..."));
      const messages = await client.get<
        { role?: string; content?: string; createdAt?: string }[]
      >(`/threads/${threadId}/messages`);

      const msgs = Array.isArray(messages) ? messages : [];

      // Step 4: Git clone/checkout
      const repoUrl = (threadData as Record<string, unknown>).repository as
        | string
        | undefined;
      const branch =
        ((threadData as Record<string, unknown>).branch as string) ?? "main";
      const repoDir = getRepoDir(threadId);

      if (repoUrl) {
        console.log(dim("  Setting up repository..."));
        cloneOrCheckout({ repoUrl, branch, targetDir: repoDir });
      }

      // Step 5: Write transcript
      const sessionId =
        ((threadData as Record<string, unknown>).sessionId as string) ??
        `session-${threadId}`;
      const entries = messagesToJsonl(msgs);
      const repoPath = repoUrl ? repoDir : process.cwd();

      if (entries.length > 0) {
        console.log(dim(`  Writing ${entries.length} transcript entries...`));
        writeTranscript({ repoPath, sessionId, entries });
      }

      // Step 6: Write manifest
      const headCommit = repoUrl
        ? getHeadCommit(repoDir)
        : "0000000000000000000000000000000000000000";

      const manifest: SessionManifest = {
        threadId,
        sessionId,
        branch,
        pulledAt: new Date().toISOString(),
        lastSyncedCommit: headCommit,
        apiEndpoint: loadConfig().apiEndpoint,
        repoPath,
      };
      saveManifest(manifest);

      // Step 7: Print instructions
      console.log();
      printSuccess("Session pulled successfully!");
      console.log();
      if (repoUrl) {
        console.log(`  ${bold("cd")} ${repoDir}`);
      }
      console.log(`  ${bold("claude --resume")} ${sessionId}`);
      console.log();
      console.log(dim(`  When done: fennec session push`));
      console.log(dim(`  Check status: fennec session status`));
    } catch (err) {
      // Rollback: release lock on failure
      console.log(dim("  Rolling back lock..."));
      try {
        await client.delete(`/threads/${threadId}/lock`);
      } catch {
        // Best effort
      }
      printError(`Pull failed: ${(err as Error).message}`);
      process.exit(1);
    }
  });

// ─── Push ────────────────────────────────────────────────────────────────

sessionCommand
  .command("push")
  .description("Push local changes back to cloud")
  .option("--force", "Skip confirmation prompts")
  .action(async (opts: { force?: boolean }) => {
    const manifest = detectManifestFromCwd();
    if (!manifest) {
      printError(
        "No active session found. Pull a thread first with `fennec session pull <thread-id>`.",
      );
      process.exit(1);
    }

    await executePush(manifest, opts.force);
  });

// ─── Status ──────────────────────────────────────────────────────────────

sessionCommand
  .command("status")
  .description("Show current session status")
  .action(async () => {
    const manifest = detectManifestFromCwd();
    if (!manifest) {
      printError(
        "No active session found. Pull a thread first with `fennec session pull <thread-id>`.",
      );
      process.exit(1);
    }

    const client = new ApiClient();

    console.log(bold("Session Status"));
    console.log(dim("─".repeat(40)));
    console.log(`  Thread:   ${shortId(manifest.threadId)}`);
    console.log(`  Session:  ${manifest.sessionId}`);
    console.log(`  Branch:   ${manifest.branch}`);
    console.log(`  Pulled:   ${relativeTime(manifest.pulledAt)}`);
    if (manifest.lastPushedAt) {
      console.log(`  Last push: ${relativeTime(manifest.lastPushedAt)}`);
    }
    console.log();

    // Local state
    const repoDir = manifest.repoPath;
    try {
      const uncommitted = getUncommittedChanges(repoDir);
      const commitsAhead = getCommitsAhead(repoDir, manifest.lastSyncedCommit);
      console.log(bold("Local State"));
      console.log(`  Uncommitted files: ${uncommitted.length}`);
      console.log(`  Commits ahead:     ${commitsAhead}`);

      // Transcript entries
      const hash = computeProjectHash(repoDir);
      const jsonlPath = path.join(
        os.homedir(),
        ".claude",
        "projects",
        hash,
        `${manifest.sessionId}.jsonl`,
      );
      const entries = readTranscript(jsonlPath);
      const newEntries = getNewEntries(entries, manifest.pulledAt);
      console.log(`  New transcript entries: ${newEntries.length}`);
    } catch {
      console.log(dim("  Unable to read local state"));
    }
    console.log();

    // Remote state
    try {
      console.log(bold("Remote State"));
      const thread = await client.get<{
        status?: string;
        updatedAt?: string;
      }>(`/threads/${manifest.threadId}`);
      console.log(
        `  Thread status: ${colorStatus(thread.status ?? "unknown")}`,
      );
      if (thread.updatedAt) {
        console.log(`  Last activity: ${relativeTime(thread.updatedAt)}`);
      }

      const lockInfo = await client.get<{
        data: {
          locked: boolean;
          lockedBy?: string;
          lockedAt?: string;
          expiresAt?: string;
        };
      }>(`/threads/${manifest.threadId}/lock`);
      const lock = lockInfo.data;
      if (lock.locked) {
        console.log(
          `  Lock: ${bold("locked")} by ${lock.lockedBy ?? "unknown"}`,
        );
        if (lock.expiresAt) {
          const expiresIn = new Date(lock.expiresAt).getTime() - Date.now();
          const hoursLeft = Math.round(expiresIn / 3600000);
          if (hoursLeft < 4) {
            console.log(
              `  \x1b[33m⚠ Lock expires in ${hoursLeft}h — push soon!\x1b[0m`,
            );
          }
        }
      } else {
        console.log(`  Lock: ${dim("unlocked")}`);
      }
    } catch {
      console.log(dim("  Unable to fetch remote state"));
    }
  });

// ─── End ─────────────────────────────────────────────────────────────────

sessionCommand
  .command("end")
  .description("Push changes and end local session")
  .option("--complete", "Mark thread as complete (instead of awaiting input)")
  .action(async (opts: { complete?: boolean }) => {
    const manifest = detectManifestFromCwd();
    if (!manifest) {
      printError("No active session found.");
      process.exit(1);
    }

    if (opts.complete) {
      const confirmed = await promptYesNo(
        "Mark thread as complete? This is typically irreversible.",
      );
      if (!confirmed) {
        console.log("Aborted.");
        return;
      }
    }

    // Execute push
    await executePush(manifest, false);

    // Set thread status
    const client = new ApiClient();
    const newStatus = opts.complete ? "complete" : "awaiting_input";
    try {
      await client.put(`/threads/${manifest.threadId}`, { status: newStatus });
      printSuccess(`Thread status set to ${colorStatus(newStatus)}`);
    } catch (err) {
      printError(`Failed to update thread status: ${(err as Error).message}`);
    }

    // Mark manifest as ended
    manifest.ended = true;
    saveManifest(manifest);
    printSuccess("Session ended.");
  });

// ─── Shared Push Logic ───────────────────────────────────────────────────

async function executePush(
  manifest: SessionManifest,
  force?: boolean,
): Promise<void> {
  const client = new ApiClient();
  const repoDir = manifest.repoPath;

  console.log(bold("Pushing session..."));
  console.log(`  Thread: ${shortId(manifest.threadId)}`);
  console.log(`  Branch: ${manifest.branch}`);
  console.log();

  // Step 1: Commit uncommitted changes
  const uncommitted = getUncommittedChanges(repoDir);
  if (uncommitted.length > 0) {
    console.log(`  ${uncommitted.length} uncommitted file(s):`);
    for (const f of uncommitted.slice(0, 10)) {
      console.log(`    ${f}`);
    }
    if (uncommitted.length > 10) {
      console.log(dim(`    ... and ${uncommitted.length - 10} more`));
    }

    const shouldCommit =
      force || (await promptYesNo("Commit these changes before pushing?"));
    if (shouldCommit) {
      commitAll(repoDir, "fennec: local session changes");
      printSuccess("Changes committed");
    } else {
      console.log(dim("  Uncommitted changes will not be synced"));
    }
  }

  // Step 2: Git push
  console.log(dim("  Pushing to remote..."));
  try {
    pushBranch(repoDir, manifest.branch);
    printSuccess("Code pushed");
  } catch (err) {
    const msg = (err as Error).message;
    if (msg.includes("rejected") || msg.includes("conflict")) {
      printError(
        "Push rejected — try `git pull --rebase` in the session repo first.",
      );
    } else {
      printError(`Git push failed: ${msg}`);
    }
    process.exit(1);
  }

  // Step 3: Sync transcript
  const hash = computeProjectHash(repoDir);
  const jsonlPath = path.join(
    os.homedir(),
    ".claude",
    "projects",
    hash,
    `${manifest.sessionId}.jsonl`,
  );
  const allEntries = readTranscript(jsonlPath);
  const newEntries = getNewEntries(allEntries, manifest.pulledAt);

  if (newEntries.length > 0) {
    console.log(dim(`  Syncing ${newEntries.length} transcript entries...`));
    try {
      await client.post(`/threads/${manifest.threadId}/messages/sync`, {
        messages: newEntries.map((e) => ({
          role: e.role ?? "user",
          content: e.content ?? "",
          timestamp: e.timestamp,
        })),
        sessionId: manifest.sessionId,
        commitSha: getHeadCommit(repoDir),
      });
      printSuccess(`${newEntries.length} messages synced`);
    } catch (err) {
      printError(`Transcript sync failed: ${(err as Error).message}`);
    }
  } else {
    console.log(dim("  No new transcript entries to sync"));
  }

  // Step 4: Release lock
  console.log(dim("  Releasing lock..."));
  try {
    await client.delete(`/threads/${manifest.threadId}/lock`);
    printSuccess("Lock released");
  } catch {
    console.log(dim("  Lock already released or expired"));
  }

  // Step 5: Update manifest
  manifest.lastSyncedCommit = getHeadCommit(repoDir);
  manifest.lastPushedAt = new Date().toISOString();
  saveManifest(manifest);

  console.log();
  printSuccess("Push complete!");
}

// ─── Utility ─────────────────────────────────────────────────────────────

function promptYesNo(question: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(`${question} (y/n) `, (answer) => {
      rl.close();
      resolve(answer.toLowerCase().startsWith("y"));
    });
  });
}
