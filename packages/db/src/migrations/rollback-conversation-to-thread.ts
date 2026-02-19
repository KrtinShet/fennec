/**
 * Rollback: conversation + execution_context -> thread
 *
 * Usage:
 *   npx tsx packages/db/src/migrations/rollback-conversation-to-thread.ts            # info only
 *   npx tsx packages/db/src/migrations/rollback-conversation-to-thread.ts --dry-run   # preview deletes
 *   npx tsx packages/db/src/migrations/rollback-conversation-to-thread.ts --force     # truncate (dev only)
 *
 * Modes:
 *   default   - Prints info about the code deploy toggle approach
 *   --dry-run - Shows what would be deleted, without executing
 *   --force   - Actually truncates conversation tables (dev environments only)
 *
 * Rollback strategy:
 *   The primary rollback mechanism is a code deploy toggle:
 *   Set FEATURE_CONVERSATION_SPLIT=false -> API services read from thread table again.
 *   The --force flag is only for dev environments to clear migrated data.
 */

import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("[rollback] DATABASE_URL environment variable is required");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

async function getCount(table: string): Promise<number> {
  const result = await sql`SELECT COUNT(*)::int as count FROM ${sql(table)}`;
  return result[0].count;
}

async function dryRun() {
  console.log("[rollback] === Dry Run Mode ===");
  console.log("[rollback] The following data would be deleted:\n");

  const conversationCount = await getCount("conversation");
  const conversationMessageCount = await getCount("conversation_message");
  const executionContextCount = await getCount("execution_context");
  const conversationExecutionCount = await getCount("conversation_execution");

  console.log(
    `[rollback]   conversation_execution: ${conversationExecutionCount} rows`,
  );
  console.log(`[rollback]   execution_context: ${executionContextCount} rows`);
  console.log(
    `[rollback]   conversation_message: ${conversationMessageCount} rows`,
  );
  console.log(`[rollback]   conversation: ${conversationCount} rows`);
  console.log(
    `\n[rollback] Total: ${conversationCount + conversationMessageCount + executionContextCount + conversationExecutionCount} rows would be deleted`,
  );
  console.log("[rollback] No changes were made (dry run).");
}

async function forceRollback() {
  console.log("[rollback] === Force Rollback Mode ===");
  console.log(
    "[rollback] WARNING: This will TRUNCATE all conversation tables!",
  );
  console.log("[rollback] This should only be used in dev environments.\n");

  // Truncate in dependency order (junction first, then leaf tables)
  console.log("[rollback] Truncating conversation_execution...");
  await sql`TRUNCATE conversation_execution CASCADE`;

  console.log("[rollback] Truncating execution_context...");
  await sql`TRUNCATE execution_context CASCADE`;

  console.log("[rollback] Truncating conversation_message...");
  await sql`TRUNCATE conversation_message CASCADE`;

  console.log("[rollback] Truncating conversation...");
  await sql`TRUNCATE conversation CASCADE`;

  console.log("\n[rollback] All conversation tables truncated.");
  console.log("[rollback] Thread tables remain untouched.");
}

async function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes("--dry-run");
  const isForce = args.includes("--force");

  console.log(
    "[rollback] Database:",
    DATABASE_URL?.replace(/:[^:@]+@/, ":***@"),
  );

  try {
    if (isDryRun) {
      await dryRun();
    } else if (isForce) {
      await forceRollback();
    } else {
      console.log("[rollback] === Conversation Rollback Info ===\n");
      console.log(
        "Rollback is a code deploy toggle: set FEATURE_CONVERSATION_SPLIT=false",
      );
      console.log(
        "in your environment variables. This causes API services to read from",
      );
      console.log(
        "the original thread table instead of the conversation table.\n",
      );
      console.log("Available flags:");
      console.log("  --dry-run  Show what would be deleted without executing");
      console.log("  --force    Truncate conversation tables (dev only)");
    }

    await sql.end();
    process.exit(0);
  } catch (error) {
    console.error("[rollback] Fatal error:", error);
    await sql.end();
    process.exit(1);
  }
}

main();
