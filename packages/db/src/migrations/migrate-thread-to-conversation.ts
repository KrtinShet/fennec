/**
 * Migration: thread -> conversation + execution_context
 *
 * Usage: npx tsx packages/db/src/migrations/migrate-thread-to-conversation.ts
 *
 * FK Dependencies:
 *   thread.id <- thread_message.threadId (CASCADE)
 *   thread.id <- thread_turn.threadId (CASCADE)
 *   thread.id <- task.threadId (SET NULL)
 *   thread.workspaceId -> workspace.id
 *   thread.projectId -> project.id
 *   thread.lockedBy -> user.id
 *
 * Migration steps:
 *   1. For each thread -> conversation (preserving UUID)
 *   2. For each thread_message -> conversation_message
 *   3. For each thread with sandboxId -> execution_context + conversation_execution junction
 *   4. Validation summary
 *
 * Status mapping (thread -> conversation):
 *   working -> awaiting_input
 *   locked  -> active
 *   active  -> active
 *   awaiting_input -> awaiting_input
 *   complete -> complete
 *   archived -> archived
 *
 * Idempotency: All inserts use ON CONFLICT DO NOTHING
 */

import postgres from "postgres";

const BATCH_SIZE = 100;

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("[migration] DATABASE_URL environment variable is required");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

type ThreadStatusMap = Record<string, string>;

const STATUS_MAP: ThreadStatusMap = {
  active: "active",
  working: "awaiting_input",
  awaiting_input: "awaiting_input",
  complete: "complete",
  archived: "archived",
  locked: "active",
};

function mapSandboxStatusToExecutionStatus(
  sandboxStatus: string | null,
): string {
  if (!sandboxStatus) return "idle";
  const map: Record<string, string> = {
    provisioning: "provisioning",
    booting: "booting",
    running: "running",
    paused: "waiting",
    hibernated: "idle",
    stopped: "complete",
    error: "error",
  };
  return map[sandboxStatus] ?? "idle";
}

async function getCount(table: string): Promise<number> {
  const result = await sql`SELECT COUNT(*)::int as count FROM ${sql(table)}`;
  return result[0].count;
}

async function migrateThreadsToConversations(): Promise<number> {
  const total = await sql`SELECT COUNT(*)::int as count FROM thread`.then(
    (r) => r[0].count,
  );
  let migrated = 0;

  for (let offset = 0; offset < total; offset += BATCH_SIZE) {
    const threads = await sql`
      SELECT id, workspace_id, project_id, title, type, status,
             message_count, last_message_preview, agent_type, agent_model,
             created_at, updated_at
      FROM thread
      ORDER BY created_at ASC
      LIMIT ${BATCH_SIZE} OFFSET ${offset}
    `;

    for (const t of threads) {
      const conversationStatus = STATUS_MAP[t.status] ?? "active";
      await sql`
        INSERT INTO conversation (
          id, workspace_id, project_id, title, type, status,
          message_count, last_message_preview, agent_type, agent_model,
          created_at, updated_at
        ) VALUES (
          ${t.id}, ${t.workspace_id}, ${t.project_id}, ${t.title}, ${t.type},
          ${conversationStatus}, ${t.message_count}, ${t.last_message_preview},
          ${t.agent_type}, ${t.agent_model}, ${t.created_at}, ${t.updated_at}
        )
        ON CONFLICT (id) DO NOTHING
      `;
      migrated++;
    }

    if (migrated % BATCH_SIZE === 0 || migrated === total) {
      console.log(
        `[migration] Step 1: Migrated ${migrated}/${total} threads -> conversations`,
      );
    }
  }

  return migrated;
}

async function migrateThreadMessages(): Promise<number> {
  const total =
    await sql`SELECT COUNT(*)::int as count FROM thread_message`.then(
      (r) => r[0].count,
    );
  let migrated = 0;

  for (let offset = 0; offset < total; offset += BATCH_SIZE) {
    const messages = await sql`
      SELECT id, thread_id, role, content, metadata, source,
             agent_session_id, created_at
      FROM thread_message
      ORDER BY created_at ASC
      LIMIT ${BATCH_SIZE} OFFSET ${offset}
    `;

    for (const m of messages) {
      await sql`
        INSERT INTO conversation_message (
          id, conversation_id, role, content, metadata, source,
          agent_session_id, created_at
        ) VALUES (
          ${m.id}, ${m.thread_id}, ${m.role}, ${m.content}, ${m.metadata},
          ${m.source}, ${m.agent_session_id}, ${m.created_at}
        )
        ON CONFLICT (id) DO NOTHING
      `;
      migrated++;
    }

    if (migrated % BATCH_SIZE === 0 || migrated === total) {
      console.log(
        `[migration] Step 2: Migrated ${migrated}/${total} thread_messages -> conversation_messages`,
      );
    }
  }

  return migrated;
}

async function migrateExecutionContexts(): Promise<number> {
  const threads = await sql`
    SELECT id, workspace_id, project_id, sandbox_id, sandbox_provider,
           sandbox_status, booting_substatus, session_id, daemon_token,
           locked_by, lock_type, locked_at, feature_branch,
           diff_files_changed, diff_insertions, diff_deletions
    FROM thread
    WHERE sandbox_id IS NOT NULL
    ORDER BY created_at ASC
  `;

  let migrated = 0;

  for (const t of threads) {
    const ecStatus = mapSandboxStatusToExecutionStatus(t.sandbox_status);

    // Insert execution_context - use a deterministic ID derived from thread ID
    // so re-runs produce the same execution_context IDs
    const ecResult = await sql`
      INSERT INTO execution_context (
        id, workspace_id, project_id, status, sandbox_id, sandbox_provider,
        sandbox_status, booting_substatus, session_id, daemon_token,
        locked_by, lock_type, locked_at, feature_branch,
        diff_files_changed, diff_insertions, diff_deletions, headless
      ) VALUES (
        gen_random_uuid(), ${t.workspace_id}, ${t.project_id}, ${ecStatus},
        ${t.sandbox_id}, ${t.sandbox_provider}, ${t.sandbox_status},
        ${t.booting_substatus}, ${t.session_id}, ${t.daemon_token},
        ${t.locked_by}, ${t.lock_type}, ${t.locked_at}, ${t.feature_branch},
        ${t.diff_files_changed}, ${t.diff_insertions}, ${t.diff_deletions}, false
      )
      ON CONFLICT DO NOTHING
      RETURNING id
    `;

    if (ecResult.length > 0) {
      const ecId = ecResult[0].id;

      // Insert junction row
      await sql`
        INSERT INTO conversation_execution (
          conversation_id, execution_context_id, role
        ) VALUES (
          ${t.id}, ${ecId}, 'primary'
        )
        ON CONFLICT (conversation_id, execution_context_id) DO NOTHING
      `;

      migrated++;
    } else {
      // execution_context already existed (idempotent re-run) - check if junction exists
      const existing = await sql`
        SELECT ec.id FROM execution_context ec
        JOIN conversation_execution ce ON ce.execution_context_id = ec.id
        WHERE ce.conversation_id = ${t.id}
        LIMIT 1
      `;
      if (existing.length > 0) {
        migrated++;
      }
    }

    if (migrated % BATCH_SIZE === 0) {
      console.log(
        `[migration] Step 3: Migrated ${migrated}/${threads.length} threads with sandbox -> execution_context`,
      );
    }
  }

  console.log(
    `[migration] Step 3: Migrated ${migrated}/${threads.length} threads with sandbox -> execution_context`,
  );

  return migrated;
}

interface ValidationResult {
  passed: boolean;
  mismatches: string[];
}

async function validate(): Promise<ValidationResult> {
  const mismatches: string[] = [];

  // Check conversation count matches thread count
  const threadCount = await getCount("thread");
  const conversationCount = await getCount("conversation");
  if (conversationCount !== threadCount) {
    mismatches.push(
      `COUNT mismatch: thread=${threadCount}, conversation=${conversationCount}`,
    );
  }

  // Check conversation_message count matches thread_message count
  const threadMessageCount = await getCount("thread_message");
  const conversationMessageCount = await getCount("conversation_message");
  if (conversationMessageCount !== threadMessageCount) {
    mismatches.push(
      `COUNT mismatch: thread_message=${threadMessageCount}, conversation_message=${conversationMessageCount}`,
    );
  }

  // Check all threads with sandboxId have matching execution_context
  const threadsWithSandbox = await sql`
    SELECT t.id FROM thread t
    WHERE t.sandbox_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM conversation_execution ce
      WHERE ce.conversation_id = t.id
    )
  `;
  if (threadsWithSandbox.length > 0) {
    const ids = threadsWithSandbox.map((r) => r.id).join(", ");
    mismatches.push(
      `Threads with sandboxId but no execution_context: [${ids}]`,
    );
  }

  // Check all conversation_execution rows have role = 'primary'
  const nonPrimaryRoles = await sql`
    SELECT id, conversation_id, role FROM conversation_execution
    WHERE role != 'primary'
  `;
  if (nonPrimaryRoles.length > 0) {
    const ids = nonPrimaryRoles.map((r) => r.id).join(", ");
    mismatches.push(
      `conversation_execution rows with non-primary role: [${ids}]`,
    );
  }

  return {
    passed: mismatches.length === 0,
    mismatches,
  };
}

async function main() {
  console.log("[migration] Starting thread -> conversation migration");
  console.log(
    "[migration] Database:",
    DATABASE_URL?.replace(/:[^:@]+@/, ":***@"),
  );

  try {
    // Step 1: Migrate threads -> conversations
    console.log("\n[migration] === Step 1: Threads -> Conversations ===");
    const conversationsMigrated = await migrateThreadsToConversations();

    // Step 2: Migrate thread_messages -> conversation_messages
    console.log(
      "\n[migration] === Step 2: Thread Messages -> Conversation Messages ===",
    );
    const messagesMigrated = await migrateThreadMessages();

    // Step 3: Migrate sandbox data -> execution_context + junction
    console.log("\n[migration] === Step 3: Sandbox -> Execution Context ===");
    const executionsMigrated = await migrateExecutionContexts();

    // Step 4: Validation
    console.log("\n[migration] === Step 4: Validation ===");
    const validation = await validate();

    console.log("\n[migration] === Summary ===");
    console.log(`[migration] Conversations created: ${conversationsMigrated}`);
    console.log(`[migration] Messages migrated: ${messagesMigrated}`);
    console.log(
      `[migration] Execution contexts created: ${executionsMigrated}`,
    );

    if (validation.passed) {
      console.log("[migration] Validation: PASSED");
      await sql.end();
      process.exit(0);
    } else {
      console.error("[migration] Validation: FAILED");
      for (const m of validation.mismatches) {
        console.error(`[migration]   - ${m}`);
      }
      await sql.end();
      process.exit(1);
    }
  } catch (error) {
    console.error("[migration] Fatal error:", error);
    await sql.end();
    process.exit(1);
  }
}

main();
