# Brain Agent, Thread Intelligence & Task Lifecycle Research

## Current State

### Brain Agent (`apps/api/src/services/brain-agent.ts`)

The brain agent is a **fully implemented but disconnected** service with four core capabilities:

1. **Mission Decomposition** (`decomposeMission`)
   - Takes a high-level mission string + optional context (project, repo structure, tech stack)
   - Calls Anthropic API (model: `claude-sonnet-4-5-20250929` or `BRAIN_AGENT_MODEL` env var)
   - Uses structured prompt from `prompts/mission-decomposition.ts` to generate TaskProposal[] (JSON array)
   - Validates proposals form an acyclic graph (DAG) — strips dependencies on cycle detection
   - Returns `TaskProposal[]` with: id, title, description, dependencies, acceptanceCriteria, estimatedCost, suggestedModel, status

2. **Proposal Message Insertion** (`insertProposalMessage`)
   - Inserts proposals as a `threadMessage` with `role: "assistant"`, `source: "system"`
   - Content is JSON: `{ type: "task_proposal", proposals: [...] }`
   - Metadata includes `{ messageType: "task_proposal", proposalCount: N }`

3. **Proposal Approval** (`approveProposals`)
   - Filters proposals where `status === "approved"`
   - Creates `task` records in DB with: title, description, status "queued", priority "medium", workspaceId, threadId, projectId, agentModel, acceptanceCriteria, dependencies (resolved from proposal IDs to task IDs), costEstimate
   - Maps inter-proposal dependency IDs to real task IDs

4. **Task Review** (`reviewTaskOutput`)
   - After a task completes, calls Anthropic to evaluate agent output against acceptance criteria
   - Returns `TaskReviewResult` with: passed (boolean), feedback, criteriaResults per criterion
   - On pass: updates task status to "completed"
   - Inserts review as `threadMessage` with `{ type: "task_review", review: result }`

5. **Dependency Resolution** (`getDispatchableTasks`, `onTaskCompleted`)
   - `getDispatchableTasks`: finds all "queued" tasks in a workspace where all dependency tasks are "completed"
   - `onTaskCompleted`: after a task completes, returns newly dispatchable tasks

### Thread Dispatch Flow

The dispatch flow has **two parallel systems** — one for interactive thread messages (TurnProcessor) and one for autonomous task execution (ThreadQueueProcessor):

#### Interactive Thread Flow (User Messages → Agent Turns)

```
POST /threads/:id/dispatch
  → threadStatusService.handleUserMessage()
    → If thread is "working": queue message (metadata.queued=true), return
    → If not working: insert message → create threadTurn → transition to "working"
      → TurnProcessor.tick() polls for pending turns
        → Claims turns via SELECT FOR UPDATE SKIP LOCKED
        → Resolves repo credentials (GitHub install token → OAuth fallback)
        → Provisions sandbox via getOrCreateSandboxForThread()
        → Sends to daemon via Unix socket: { type: "claude", prompt, model, sessionId, threadId, threadChatId: turnId }
          → Daemon event callback (POST /api/daemon-event):
            → handleDaemonEvent(): inserts messages, updates thread, captures sessionId
            → On terminal event: calls onAgentTurnComplete()
              → Checks for queued messages → dispatches next OR transitions to "awaiting_input"
```

#### Autonomous Task Flow (Queue → Sandbox → Agent)

```
ThreadQueueProcessor.tick() polls for queued tasks
  → Claims tasks via SELECT FOR UPDATE SKIP LOCKED (priority ordering: critical > high > medium > low)
  → Rate limits per workspace (token bucket: 5 tokens/minute)
  → executeTask():
    → Validates thread exists, checks thread lock
    → Provisions sandbox if needed
    → Builds prompt: "Task: {title}\nDescription: {description}\nAcceptance Criteria: {criteria}"
    → Sends to daemon: { type: "claude", threadChatId: taskId (not a UUID turn) }
  → On completion: daemon-event receives result
    → Terminal event handling skips threadTurn update for non-UUID threadChatId
    → Calls onAgentTurnComplete() which handles queued messages
```

### Task/Sprint Data Model

**Task Schema** (`packages/db/src/schema/task.ts`):

- id, title, description, status (pending/queued/running/completed/failed), priority (low/medium/high/critical)
- workspaceId, threadId, projectId, sprintId (nullable FK to sprint)
- agentModel, acceptanceCriteria, tags, dependencies (JSONB string[])
- retryCount, retryAfter, errorMessage, failedAt
- assignedTo, costEstimate, actualCost

**Sprint Schema** (`packages/db/src/schema/sprint.ts`):

- id, name, goal, description, status (planning/active/completed)
- workspaceId, projectId
- startDate, endDate

**Thread Turn Schema** (`packages/db/src/schema/thread-turn.ts`):

- id, threadId, status (pending/processing/completed/failed)
- promptMessageId, permissionMode (plan/full), model
- retryCount, retryAfter, errorMessage, failedAt

### Task Proposal UI (`apps/web/src/components/chat/task-proposal-card.tsx`)

The `TaskProposalCard` component renders task proposals in the chat with:

- Summary header with task count and total cost estimate
- Individual `TaskCard` components with expand/collapse for details (description, acceptance criteria, dependencies)
- Per-task actions: Approve / Edit / Dismiss
- Global actions: "Approve All" (creates tasks via `useCreateTask` mutation), "Add to Sprint" dropdown (currently hardcoded), "Dismiss All"
- On "Approve All": iterates proposals, calls `createTask.mutateAsync()` for each
- **Sprint dropdown is mocked** — shows hardcoded "Auth System v1" and "Week 12 Deliverables" options

### Task/Sprint Pages (Frontend)

**Tasks page** (`apps/web/src/app/(dashboard)/tasks/page.tsx`):

- Kanban board (pending/running/done/failed columns), list view, and graph view
- Create Task dialog with: title, description, priority, model selector, agent harness selector
- Filter by status, priority, search
- Task detail page with: overview, code changes, versions, agent chat tabs
- Real-time progress tracking via agentRunMap (currently empty placeholder)

**Sprints page** (`apps/web/src/app/(dashboard)/sprints/page.tsx`):

- Lists sprints grouped by status (active/planning/completed) with burndown charts
- Sprint detail page with: progress ring, stats grid, burndown chart, task list, version timeline, AI retrospective
- New Sprint page with: name, goal, duration, date selection, task selection with AI suggestion, model selector

### API Routes & Services

**Task routes** (`apps/api/src/routes/task.ts`):

- Full CRUD: GET/POST/PUT/DELETE `/projects/:projectId/tasks[/:id]`
- POST `/tasks/:id/assign` — assign to user
- POST `/tasks/:id/retry` — resets status to "pending", clears error
- WebSocket broadcasts on create/update/delete

**Sprint routes** (`apps/api/src/routes/sprint.ts`):

- Full CRUD + POST `/sprints/:id/start` and `/sprints/:id/complete`
- WebSocket broadcasts on CRUD + start/complete

**Task service** (`apps/api/src/services/task.ts`):

- Pure CRUD + assign + retry — no business logic for state machines
- createTask creates with default status "pending" (not "queued")

**Sprint service** (`apps/api/src/services/sprint.ts`):

- Pure CRUD + startSprint (→ active) + completeSprint (→ completed)
- No logic to assign tasks to sprints or start task execution

---

## Gaps

### 1. Brain Agent NOT Auto-Triggered from Thread Flow

**Exact insertion point needed**: When a user sends a message via `POST /threads/:id/dispatch`, it goes through `handleUserMessage()` → creates a `threadTurn` → `TurnProcessor` picks it up → sends to daemon.

The brain agent's `decomposeMission()` is **never called** from this flow. There's no logic anywhere that:

- Detects that a user message is a "mission" (vs. a regular conversation message)
- Calls `decomposeMission()` to generate proposals
- Calls `insertProposalMessage()` to render proposals in chat
- Waits for user approval before calling `approveProposals()`

**Missing integration**: The brain agent needs to be invoked either:

- (a) **Server-side**: After the agent turn completes, analyze the assistant's response for mission/decomposition intent and auto-generate proposals; OR
- (b) **Agent-side**: The Claude agent running in the sandbox could output structured task proposals via a tool call or special output format; OR
- (c) **Explicit trigger**: A specific user action (e.g., `/decompose` command or "Decompose" button) triggers `decomposeMission()` with the conversation context

### 2. No Sprint Auto-Creation from Conversation

- Sprint creation is fully manual via the `/sprints/new` page
- The brain agent has no concept of sprints — it generates task proposals but doesn't group them into sprints
- The "Add to Sprint" dropdown in `TaskProposalCard` is **hardcoded UI** with no real sprint data
- No flow to: decompose → propose tasks → auto-create sprint → assign tasks to sprint

### 3. Task Approval → Sprint → Execution Loop Not Wired

**Current flow breaks at multiple points:**

1. `TaskProposalCard.handleApproveAll()` creates tasks via `POST /projects/:projectId/tasks` with status "pending" (via task service `createTask`)
2. But the `ThreadQueueProcessor` polls for tasks with status **"queued"**, not "pending"
3. There's no code that transitions tasks from "pending" → "queued" (brain-agent's `approveProposals` sets "queued" directly, but the UI-driven flow uses `createTask` which defaults to "pending")
4. Tasks created from proposals don't get assigned to a sprint
5. No code connects sprint.start → queue all sprint's tasks for execution

### 4. Task Review After Completion Not Auto-Triggered

- `reviewTaskOutput()` exists in brain-agent.ts but is never called
- When `handleDaemonEvent()` detects a terminal event, it calls `onAgentTurnComplete()` which only handles queued messages and thread status transitions
- No hook to capture the agent's final output and pass it to `reviewTaskOutput()`
- The `onTaskCompleted()` function in brain-agent.ts returns newly dispatchable tasks but is also never called
- After a task completes or fails, nothing triggers the next step in the intelligence loop

### 5. Missing Dependency Cascade

The dependency system is **partially built but not activated**:

- `task.dependencies` is a JSONB string[] field in the schema
- `brain-agent.ts` has `getDispatchableTasks()` that checks if all dependency tasks are completed
- `approveProposals()` maps proposal dependency IDs to real task IDs
- **BUT**: `ThreadQueueProcessor.claimTasks()` does **not** check dependencies — it claims any queued task ordered by priority/creation time
- `onTaskCompleted()` is never called, so unblocked tasks are never identified
- No event fires when a task transitions to "completed" that would cascade to dependents

### 6. Additional Gaps

- **No thread → brain agent context passing**: `decomposeMission()` needs `mission`, `projectContext`, `repoStructure`, `techStack` — none of these are extracted from thread conversation
- **No approval mechanism**: UI has approve/dismiss buttons but the backend doesn't receive approval signals to trigger `approveProposals()`
- **Sprint ↔ Task binding**: `task.sprintId` FK exists but is never set during the proposal approval flow
- **Sprint execution**: No logic to start executing all tasks in a sprint when sprint starts
- **Cost tracking**: Brain agent sets `costEstimate` on tasks; `daemon-event.ts` records actual costs via `insertCostEvent()` but doesn't update `task.actualCost`
- **Review feedback loop**: When `reviewTaskOutput()` fails a task, there's no mechanism to re-queue the task with feedback
- **Task status "pending" vs "queued"**: Semantic confusion — UI creates with "pending", brain agent creates with "queued", queue processor picks up "queued"

---

## Recommendations

### 1. Insert Brain Agent into the Dispatch Flow

**Option A (Recommended): Agent-side structured output**

The sandbox agent (Claude CLI) should be enhanced with a system prompt or CLAUDE.md that instructs it to output structured task proposals when it detects a mission. The daemon captures this structured output and routes it:

```
User message → dispatch → daemon/agent → agent detects mission
  → Agent outputs: { type: "task_proposal", proposals: [...] }
  → daemon-event receives this as a message → recognizes structured type
  → Inserts as threadMessage with messageType: "task_proposal"
  → Frontend renders TaskProposalCard
```

**Option B: Server-side brain agent call**

Add a brain agent middleware/hook in the dispatch flow:

```
handleUserMessage() → create turn → TurnProcessor → daemon
  → On agent turn complete:
    → Analyze assistant's final response
    → If contains mission/decomposition signals: call decomposeMission()
    → Insert proposals as message
```

**Recommendation**: Option A is more natural because the conversational agent already understands context. Option B requires re-analyzing text the agent already produced.

### 2. Wire Auto Sprint Creation

Add a new service function `createSprintFromProposals()`:

```typescript
// In brain-agent.ts or a new sprint-intelligence.ts
async function createSprintFromProposals({
  db,
  proposals,
  workspaceId,
  projectId,
  threadId,
}) {
  // 1. Create sprint with auto-generated name and goal
  const sprint = await createSprint({
    db,
    projectId,
    workspaceId,
    name,
    goal,
    startDate,
    endDate,
  });
  // 2. Create tasks from proposals with sprintId
  const tasks = await approveProposals({
    db,
    threadId,
    workspaceId,
    projectId,
    proposals,
  });
  // 3. Assign tasks to sprint
  for (const task of tasks) {
    await db
      .update(task)
      .set({ sprintId: sprint.id })
      .where(eq(task.id, task.id));
  }
  return { sprint, tasks };
}
```

Update the TaskProposalCard's "Add to Sprint" to:

- Fetch real sprints from `useGetSprints()`
- Include "Auto-create Sprint" option that calls a new API endpoint

### 3. Full Intelligence Loop Architecture

The complete loop should work as:

```
1. DECOMPOSE: User sends mission → Brain agent decomposes into proposals
2. PROPOSE:   Proposals rendered in thread chat as TaskProposalCard
3. APPROVE:   User approves/edits/dismisses individual tasks or all
4. SPRINT:    Approved tasks auto-grouped into sprint (or user selects)
5. QUEUE:     Sprint.start → all sprint tasks transition pending → queued
6. EXECUTE:   ThreadQueueProcessor picks up queued tasks (respecting dependencies)
7. STREAM:    Agent executes in sandbox → streams output → daemon-event ingests
8. REVIEW:    On task completion → brain agent reviews output vs acceptance criteria
9. CASCADE:   If review passes → mark completed → check dependents → dispatch unblocked
10. ITERATE:  If review fails → re-queue with feedback → agent retries
11. COMPLETE: All sprint tasks done → auto-complete sprint → notify user
```

### 4. Specific Wiring Changes Needed

#### a) Approval API endpoint

```
POST /threads/:threadId/proposals/approve
Body: { proposalIds: string[], sprintId?: string }
→ Calls approveProposals() with approved proposals
→ Optionally assigns to sprint
→ Returns created tasks
```

#### b) Task status fix

- `createTask` service should accept `status` param (default "pending" for manual, "queued" for approved proposals)
- OR add explicit `queueTask()` function that transitions pending → queued

#### c) Dependency-aware queue processor

```typescript
// In ThreadQueueProcessor.claimTasks():
// Add WHERE clause to check all dependencies are completed:
AND NOT EXISTS (
  SELECT 1 FROM jsonb_array_elements_text(task.dependencies) AS dep_id
  WHERE NOT EXISTS (
    SELECT 1 FROM task AS dep WHERE dep.id = dep_id::uuid AND dep.status = 'completed'
  )
)
```

#### d) Post-completion hooks

In `handleDaemonEvent()`, after terminal event processing:

```typescript
if (isTerminal && !isError) {
  // For task executions (non-UUID threadChatId = task ID):
  if (!UUID_RE.test(threadChatId)) {
    // 1. Call reviewTaskOutput() with agent's output
    const review = await reviewTaskOutput({
      db,
      taskId: threadChatId,
      agentOutput,
    });
    // 2. If passed, cascade to dependents
    if (review.passed) {
      const unblocked = await onTaskCompleted({
        db,
        completedTaskId: threadChatId,
        workspaceId,
      });
      // 3. Queue unblocked tasks
      for (const task of unblocked) {
        await db
          .update(task)
          .set({ status: "queued" })
          .where(eq(task.id, task.id));
      }
    }
    // 4. If failed, re-queue with feedback
    else {
      await db
        .update(task)
        .set({
          status: "queued",
          description: appendFeedback(original, review.feedback),
        })
        .where(eq(task.id, threadChatId));
    }
  }
}
```

#### e) Sprint lifecycle automation

```typescript
// New service: sprint-executor.ts
async function startSprintExecution({ db, sprintId }) {
  // 1. Get all tasks in sprint
  const tasks = await getTasksBySprint(db, sprintId);
  // 2. Queue tasks that have no unmet dependencies
  for (const task of tasks) {
    if (allDependenciesMet(task)) {
      await db.update(task).set({ status: "queued" });
    }
  }
}

async function checkSprintCompletion({ db, sprintId }) {
  const tasks = await getTasksBySprint(db, sprintId);
  const allDone = tasks.every(
    (t) => t.status === "completed" || t.status === "failed",
  );
  if (allDone) {
    await completeSprint({ db, sprintId });
    // Insert completion message in thread
  }
}
```

### 5. Summary of Key Files to Create/Modify

| File                                                  | Action     | Purpose                                                  |
| ----------------------------------------------------- | ---------- | -------------------------------------------------------- |
| `apps/api/src/services/brain-agent.ts`                | Modify     | Wire into dispatch flow, add approval endpoint logic     |
| `apps/api/src/services/sprint-executor.ts`            | **Create** | Sprint lifecycle automation (start → queue → complete)   |
| `apps/api/src/services/daemon-event.ts`               | Modify     | Add post-completion hooks (review, cascade, re-queue)    |
| `apps/api/src/services/queue.ts`                      | Modify     | Add dependency checking to `claimTasks()`                |
| `apps/api/src/services/task.ts`                       | Modify     | Add `queueTask()`, accept status param in `createTask()` |
| `apps/api/src/routes/thread.ts`                       | Modify     | Add `POST /threads/:id/proposals/approve` endpoint       |
| `apps/api/src/services/thread-status.ts`              | Modify     | Hook brain agent into `onAgentTurnComplete()`            |
| `apps/web/src/components/chat/task-proposal-card.tsx` | Modify     | Wire real sprint data, approval API calls                |
| `apps/web/src/api/task.ts`                            | Modify     | Add `useApproveProposals()` hook                         |
| `packages/types/src/brain.ts`                         | Modify     | Add sprint-related types if needed                       |
