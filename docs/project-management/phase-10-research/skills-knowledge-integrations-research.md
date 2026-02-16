# Phase 10 Research: Skills, Knowledge Systems, Flow Engine & External Integrations

## Current State

### Flow Engine

**Location:** `apps/api/src/services/flow-engine.ts`, `apps/api/src/services/flow.ts`, `apps/api/src/routes/flow.ts`

#### Node Types (in `dispatchAction`)

| Node Type           | Behavior                                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `trigger`           | Returns `{ triggered: true, timestamp }` — entry node                                                             |
| `cron`              | Same as trigger — identified as cron-scheduled entry point                                                        |
| `manual`            | Same as trigger — manually triggered entry point                                                                  |
| `create_thread`     | Creates a new thread + initial message in a project; resolves `workspaceId` from `projectId`                      |
| `run_task`          | Creates a task record with `status: "queued"` in the DB — does NOT actually dispatch to sandbox                   |
| `send_notification` | Sends WebSocket notification via `broadcastNotification` to a specific `userId`                                   |
| `condition`         | Evaluates conditions: `status_check`, `output_contains`, `cost_threshold`; branches true/false via `sourceHandle` |
| `approval_gate`     | Returns `{ paused: true, requiresApproval: true }` — halts flow (no resume mechanism implemented)                 |

#### Execution Model

- **Topological traversal**: Finds trigger node, follows edges recursively via `executeNode()`
- **Sequential edge execution**: For non-condition nodes, outgoing edges are followed sequentially (not parallel)
- **Step tracking**: Each node execution creates a `flow_run_step` record with input/output/status
- **Error handling**: Failed steps get `status: "failed"` + error message; run gets `status: "failed"`

#### Triggers (How flows start)

- **Manual**: Via `POST /projects/:projectId/flows/:id/trigger` (user-initiated from UI)
- **Cron**: `processDueAutomations()` scans `automation` table for `enabled=true` and `nextRunAt <= now`, but the actual execution is a TODO — it only updates `lastRunAt` and clears `nextRunAt`, doesn't actually fire flows
- **Event**: Not wired to the webhook handler — no code connects GitHub webhook events to flow triggers

#### Templates System

- DB table: `flow_template` stores `name`, `description`, `category`, `config` (JSONB)
- Frontend: Templates are displayed in flows list page and "New Flow" page
- 4 categories defined in frontend types: `code_review`, `testing`, `deployment`, `project_management`
- Templates use rich step types on the frontend (`action`, `condition`, `ai_step`) with AI personas
- **Gap**: Templates are stored in DB but there's no seed data / migration to populate them
- **Gap**: Frontend defines `FlowStepAIConfig` with personas (`pr_reviewer`, `bug_analyst`, `sprint_analyst`, `general`) but the backend `dispatchAction` doesn't handle `ai_step` — it falls through to the default "Unknown node type" handler

#### Flow Approval System

- Full DB schema: `flow_approval` table with status (`pending`, `approved`, `rejected`)
- API routes: `GET /projects/:projectId/flow-approvals`, `POST /flow-approvals/:id/approve`, `POST /flow-approvals/:id/reject`
- Frontend: Approval cards with approve/reject buttons + discussion button (discussion not wired)
- **Gap**: `approval_gate` node in engine returns `{ paused: true }` but doesn't actually create a `flow_approval` record or pause the run

#### API Routes (flow.ts)

| Route                                    | Method | Description            |
| ---------------------------------------- | ------ | ---------------------- |
| `/flow-templates`                        | GET    | List all templates     |
| `/projects/:projectId/flows`             | GET    | List flows for project |
| `/projects/:projectId/flows`             | POST   | Create flow            |
| `/projects/:projectId/flows/:id`         | GET    | Get flow by ID         |
| `/projects/:projectId/flows/:id`         | PUT    | Update flow            |
| `/projects/:projectId/flows/:id`         | DELETE | Delete flow            |
| `/projects/:projectId/flows/:id/trigger` | POST   | Trigger a flow run     |
| `/flows/:id/runs`                        | GET    | Get run history        |
| `/projects/:projectId/flow-approvals`    | GET    | Get pending approvals  |
| `/flow-approvals/:id/approve`            | POST   | Approve a flow run     |
| `/flow-approvals/:id/reject`             | POST   | Reject a flow run      |

#### Frontend Flow Types (`apps/web/src/types/flow.ts`)

- `TriggerType`: `event`, `schedule`, `manual`
- `EventType`: `pr_opened`, `pr_updated`, `pr_merged`, `push`, `issue_opened`
- `StepType`: `action`, `condition`, `ai_step`
- `AIPersona`: `pr_reviewer`, `bug_analyst`, `sprint_analyst`, `general`
- `ActionType`: `fetch_pr_diff`, `fetch_ci_results`, `post_github_comment`, `create_github_issue`, `trigger_github_action`, `notify_activity_feed`, `gather_sprint_data`, `save_retrospective`
- `OutputFormat`: `review_comments`, `bug_tickets`, `summary`, `structured_json`
- `FlowCategory`: `code_review`, `testing`, `deployment`, `project_management`

---

### GitHub Integration

**Location:** `apps/api/src/routes/github-webhook.ts`, `apps/api/src/services/github-webhook.ts`, `apps/api/src/services/github.ts`

#### Webhook Handler (`github-webhook.ts` route)

- Single endpoint: `POST /webhooks/github`
- Verifies `x-hub-signature-256` using HMAC SHA-256
- Fire-and-forget async processing (responds 200 immediately)

#### Events Handled

| Event Type                              | Handler                  | Behavior                                                                      |
| --------------------------------------- | ------------------------ | ----------------------------------------------------------------------------- |
| `pull_request` (opened)                 | `handlePullRequestEvent` | Inserts `github_pr` record; attempts to match thread via `findThreadByBranch` |
| `pull_request` (closed)                 | `handlePullRequestEvent` | Updates `github_pr` state to `merged` or `closed`                             |
| `pull_request` (reopened)               | `handlePullRequestEvent` | Updates `github_pr` state to `open`                                           |
| `issue_comment` (created)               | `handleCommentEvent`     | Checks for `@fennec` mention; if found, calls `createThreadFromMention`       |
| `pull_request_review_comment` (created) | `handleCommentEvent`     | Same as issue_comment — checks `@fennec` mention                              |
| `check_run` (created)                   | `handleCheckRunEvent`    | Inserts `github_check_run` record; matches thread via branch                  |
| `check_run` (completed/rerequested)     | `handleCheckRunEvent`    | Updates status/conclusion on existing check run                               |

#### @fennec Mention Flow

1. `extractFennecMention(body)` — Regex: `/@fennec\b\s*(.*)/is` extracts the message after `@fennec`
2. `handleCommentEvent(payload)` — Returns `FennecMentionResult` with `message`, `prNumber`, `prTitle`, `repoFullName`, `commentUrl`, `installationId`
3. `createThreadFromMention(db, mention)` — Looks up `repository` by `owner`/`name`, joins with `project` for `workspaceId`, creates thread + initial message with metadata
4. **Gap**: Thread is created with `status: "awaiting_input"`, not `"active"` — it doesn't auto-queue for processing

#### GitHub App Service (`github.ts`)

- **GitHub App authentication** via `@octokit/app` and `@octokit/rest`
- **Installation token caching**: In-memory cache with 55-min TTL (tokens last 60min)
- `getInstallationToken(installationId)` — Gets or refreshes installation access token
- `getInstallationOctokit(installationId)` — Returns authenticated Octokit instance
- `verifyWebhookSignature(payload, signature, secret)` — HMAC SHA-256 timing-safe comparison
- **Config**: Requires `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_WEBHOOK_SECRET`

#### Thread-Branch Matching

- `findThreadByBranch(db, branchName)` — Looks up `github_pr` by `headBranch`, returns linked thread
- Used by PR opened + check run events to auto-associate GitHub activity with threads

---

### Workspace Config

**Location:** `apps/api/src/routes/workspace.ts`, `apps/api/src/services/workspace.ts`, `apps/web/src/app/(dashboard)/settings/page.tsx`

#### Backend Workspace Model

- CRUD operations on `workspace` table: name, slug, description, accentColor, ownerId
- Budget fields on table: `budget_daily_usd`, `budget_weekly_usd`, `budget_monthly_usd`, `budget_hard_stop`, `budget_auto_downgrade`
- Member management: add/remove/update roles (`owner`, `admin`, `member`)
- **Gap**: `updateWorkspace` only allows `name`, `slug`, `description`, `accentColor` — budget fields are not exposed via the update API

#### Frontend Settings Page (localStorage-based)

Settings are stored in `localStorage` under `fennec-settings` key, NOT persisted to the backend:

| Tab             | Settings                                                                                                                                                                                                        |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Workspace**   | Default model, budget controls (daily/weekly/monthly + hard stop), accent color, env vars (key-value pairs), notification preferences (task completion/failure, budget alerts, sprint completion, daily digest) |
| **AI & Agents** | Default model ID (via ModelSelector component), default agent harness (claude_code, codex, custom — via AgentHarnessSelector)                                                                                   |
| **Project**     | Linked repositories (mock data), agent config (model, max retries, timeout, cost limit per task), code style text                                                                                               |
| **Global**      | Anthropic API key, OpenAI API key, daemon URL, theme, keyboard shortcuts reference                                                                                                                              |
| **Billing**     | BillingTab component (separate)                                                                                                                                                                                 |
| **Account**     | AccountTab component (separate)                                                                                                                                                                                 |

#### Environment Variables

- **Frontend**: Key-value pairs stored in localStorage under workspace settings
- **Database**: `environment_variable` table exists per-repository (not per-workspace), with `encrypted_value`
- **Gap**: Frontend env vars are not synced to the DB `environment_variable` table
- **Gap**: No mechanism to inject env vars into agent sandboxes at runtime

#### Agent Configuration

- Frontend stores agent config (model, retries, timeout, cost limit) in localStorage
- **Gap**: This config is NOT read by the daemon or task queue when spawning agents
- **Gap**: Code style preferences exist but aren't injected into agent system prompts

---

### Database Schema — Complete Table Inventory

#### Auth Tables

| Table          | Description                                            |
| -------------- | ------------------------------------------------------ |
| `user`         | User accounts (id, name, email, image)                 |
| `session`      | Auth sessions (token, expiry, userId)                  |
| `account`      | OAuth accounts (providerId, accessToken, refreshToken) |
| `verification` | Email verification tokens                              |

#### Core Domain Tables

| Table              | Description                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `workspace`        | Workspaces with budget fields                                                                           |
| `workspace_member` | User-workspace membership (owner/admin/member)                                                          |
| `project`          | Projects within workspaces                                                                              |
| `repository`       | Git repositories linked to projects (url, owner, name, branch, languages)                               |
| `thread`           | Threads — universal entry point (type, agentType, agentModel, sandbox fields)                           |
| `thread_message`   | Messages within threads (role, content, metadata, source)                                               |
| `thread_turn`      | Turn-based processing queue (status, permissionMode, model)                                             |
| `task`             | Autonomous tasks (status, priority, sprint, agent model, acceptance criteria, tags, dependencies, cost) |
| `sprint`           | Time-boxed groupings (name, goal, dates, status)                                                        |
| `session_sync`     | Session synchronization tracking (direction, sessionId, commitSha)                                      |

#### Flow/Automation Tables

| Table           | Description                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------- |
| `flow_template` | Flow templates (name, category, config JSONB)                                               |
| `flow`          | Flow instances per project (name, templateId, config JSONB, status)                         |
| `flow_run`      | Individual flow executions (status, input, output, timestamps)                              |
| `flow_run_step` | Per-node execution records within a run                                                     |
| `flow_approval` | Approval gates for flow runs                                                                |
| `automation`    | Cron/event automations per workspace (triggerType, triggerConfig, actionType, actionConfig) |

#### GitHub Tables

| Table              | Description                                                       |
| ------------------ | ----------------------------------------------------------------- |
| `github_pr`        | PR tracking (threadId, prNumber, state, branches, installationId) |
| `github_check_run` | CI check runs (threadId, checkRunId, status, conclusion)          |

#### Infrastructure Tables

| Table                  | Description                                                         |
| ---------------------- | ------------------------------------------------------------------- |
| `credential`           | Per-workspace credentials (provider, type, encrypted value, status) |
| `mcp_server`           | MCP server configs per repository (command, args, env, transport)   |
| `setup_script`         | Repository setup scripts (content, last run info)                   |
| `environment_variable` | Per-repository env vars (key, encrypted value, isSecret)            |
| `activity_event`       | Activity feed events (type, actor, description, data JSONB)         |
| `cost_event`           | Cost tracking (model, tokens, amountUsd, per task/thread)           |

#### Billing Tables

| Table                 | Description                                               |
| --------------------- | --------------------------------------------------------- |
| `subscription`        | Per-workspace subscriptions (tier, status, Stripe fields) |
| `user_credit`         | Credit transactions (type, amount, description)           |
| `user_credit_balance` | Current balance with auto-reload settings                 |
| `usage_record`        | Period-based usage aggregation                            |

#### Onboarding Tables

| Table             | Description                                                        |
| ----------------- | ------------------------------------------------------------------ |
| `user_onboarding` | User onboarding progress (completedSteps, skippedSteps, dismissed) |

---

## Gaps Analysis

### 1. No Skills System

- **No tables exist** for skills, custom knowledge, or agent instructions at workspace/project level
- The `code style` field in settings is localStorage-only and not injected into agent context
- No concept of "workspace skills" (reusable instruction sets agents should follow)
- No way to define domain-specific rules (e.g., "always use Python 3.11", "follow our API naming conventions")
- The `FlowStepAIConfig.custom_instructions` is defined in types but only used for flow AI steps, not general agent execution

### 2. No Knowledge Base System

- **No tables exist** for storing documentation, API schemas, or reference materials
- No RAG (retrieval-augmented generation) infrastructure
- No document upload/indexing capability
- No way for agents to reference project-specific docs during task execution
- The MCP server config exists (`mcp_server` table) but there's no knowledge-specific MCP integration

### 3. No External Integrations Beyond GitHub

- **GitHub** is the only external integration (webhook handler + App authentication)
- **No Slack integration** — no webhook receiver, no bot, no notification channel
- **No Telegram/WhatsApp/Discord** — no messaging platform integrations
- **No Jira/Linear** — no issue tracker sync
- **No CI/CD triggers** — flow `ActionType` defines `trigger_github_action` but it's not implemented
- The `credential` table exists for generic provider credentials but only GitHub is used

### 4. No Workspace Templates

- No concept of pre-configured workspace setups
- No way to create a "Salesforce Builder" or "Mobile Dev" or "DevOps" workspace template
- Each workspace starts blank — no skill presets, no pre-configured flows, no agent personas

### 5. No Custom Agent Personas

- Threads have `agentType` (claude, gemini, codex, amp, opencode) and `agentModel` fields
- But no way to define custom personas with specific system prompts, behaviors, or tool access
- The `AIPersona` type in flow types (`pr_reviewer`, `bug_analyst`, etc.) is frontend-only
- No persona table or configuration in the database

### 6. Flow Engine Incomplete

- **`ai_step` not implemented**: Backend doesn't handle the `ai_step` node type — falls through to "Unknown"
- **Approval gate doesn't actually pause**: Returns `{ paused: true }` but doesn't create `flow_approval` record or suspend execution
- **Cron scheduler incomplete**: `processDueAutomations` marks automations as executed but doesn't actually fire the flow/action
- **No event-to-flow bridge**: GitHub webhook events don't trigger flows — the `event` trigger type is defined but not wired
- **No `run_task` dispatch**: `run_task` node creates a DB record but doesn't trigger sandbox provisioning
- **Sequential-only execution**: Multiple outgoing edges are followed sequentially, no parallel execution
- **No variable interpolation**: Node data uses static values; no way to reference previous step outputs in templates
- **No loop/retry support**: Failed steps fail the entire run; no retry logic
- **No template seed data**: `flow_template` table exists but no templates are seeded

### 7. Settings Not Backend-Persisted

- Most settings are localStorage-only (env vars, agent config, budget controls, notifications)
- Budget fields exist on `workspace` table but aren't updated via the API
- No API for workspace settings CRUD
- Agent harness selection isn't persisted or used by task dispatch

---

## Recommendations

### 1. Skills System Design

**New tables:**

```
workspace_skill
  - id, workspace_id, name, description, type (instruction | rule | template)
  - content (text — the actual instruction/rule)
  - scope (workspace | project | agent_type)
  - enabled, priority (for ordering)
  - created_at, updated_at

project_skill (inherits from workspace but allows project-level overrides)
  - id, project_id, workspace_skill_id (nullable — can be project-only)
  - content_override (nullable — override parent skill content)
  - enabled
```

**How it works:**

- Skills are loaded at agent spawn time: workspace skills + project skills merged in priority order
- Injected into the agent's system prompt as a CLAUDE.md-like section
- Types: `instruction` (positive — "always do X"), `rule` (negative — "never do Y"), `template` (code patterns to follow)
- UI: Settings > Skills tab — CRUD with categories, drag-to-reorder

### 2. Knowledge Base Design

**New tables:**

```
knowledge_document
  - id, workspace_id, project_id (nullable)
  - title, content, content_type (markdown | api_schema | code_snippet | url)
  - source_url (optional — for indexed web docs)
  - embedding_status (pending | indexed | failed)
  - chunk_count, token_count
  - created_at, updated_at

knowledge_chunk
  - id, document_id
  - content, embedding (vector — pgvector)
  - chunk_index, token_count
```

**Architecture:**

- Upload docs/URLs in Settings > Knowledge
- Process with chunking + embedding (pgvector extension)
- At agent spawn, inject relevant chunks based on task/thread context
- MCP server for knowledge retrieval (agents can search the knowledge base during execution)

### 3. External Integration Architecture

**New tables:**

```
integration
  - id, workspace_id, provider (slack | telegram | discord | linear | jira)
  - config (JSONB — webhook URL, bot token, channel ID, etc.)
  - status (active | paused | error)
  - credential_id (FK to credential table)
  - created_at, updated_at

integration_event_log
  - id, integration_id, direction (inbound | outbound)
  - event_type, payload, status (delivered | failed | retried)
  - created_at
```

**Webhook Adapter Pattern:**

- Generic `POST /webhooks/:provider` endpoint
- Provider-specific adapter classes: `SlackAdapter`, `TelegramAdapter`, `DiscordAdapter`
- Each adapter: verifies signature, normalizes payload to internal event, routes to handler
- Outbound: Notification service sends via adapter based on workspace integration config

**Priority integrations:**

1. **Slack** — Most common team tool; bot for thread notifications + @fennec commands
2. **Linear/Jira** — Issue sync (bidirectional: Fennec tasks ↔ external issues)
3. **Discord** — Developer community use case
4. **Telegram/WhatsApp** — Mobile notification channels

### 4. Workspace Template System

**New tables:**

```
workspace_template
  - id, name, description, category (saas | mobile | devops | data | custom)
  - icon, accent_color
  - default_skills (JSONB — array of skill definitions)
  - default_flows (JSONB — array of flow template IDs)
  - default_integrations (JSONB — array of integration configs)
  - agent_config (JSONB — default model, harness, retries, etc.)
  - created_at
```

**Predefined templates:**

- **SaaS Builder**: PR review flow, code style rules, API conventions skills
- **Mobile Dev**: Build/test flow, platform-specific skills (iOS/Android)
- **DevOps**: Deployment flows, infrastructure-as-code skills, monitoring integrations
- **Data Pipeline**: ETL flow templates, data quality skills

**Workflow:** New workspace → pick template → pre-configures skills, flows, integrations

### 5. Agent Persona Customization

**New tables:**

```
agent_persona
  - id, workspace_id
  - name, description, avatar_url
  - system_prompt (text — custom instructions for this persona)
  - model_override (nullable — force specific model)
  - harness_override (nullable — force specific agent runtime)
  - skill_ids (JSONB — array of skill IDs this persona uses)
  - tool_permissions (JSONB — which MCP tools are allowed)
  - created_at, updated_at
```

**How it works:**

- Define personas in Settings > AI & Agents > Personas
- Assign personas to threads or tasks
- System prompt is composed: base prompt + persona prompt + workspace skills + project skills
- Example personas: "Senior Code Reviewer", "Security Analyst", "Technical Writer"

### 6. Flow Engine Completion

**Priority fixes:**

1. **Implement `ai_step` node**: Dispatch to agent via thread/task creation, wait for result
2. **Wire approval gate**: Create `flow_approval` record, set run status to `pending_approval`, implement resume-on-approve
3. **Wire cron scheduler**: Actually execute automation actions, implement cron expression parsing for `nextRunAt` recalculation
4. **Bridge webhooks to flows**: When GitHub events arrive, find matching flows with event triggers and execute them
5. **Wire `run_task` to sandbox**: Actually dispatch task to queue after creation
6. **Implement `fetch_pr_diff`**: Use `getInstallationOctokit` to fetch PR diff
7. **Implement `post_github_comment`**: Use Octokit to post review comments
8. **Implement `create_github_issue`**: Use Octokit to create issues
9. **Template seeding**: Create default flow templates via migration
10. **Variable interpolation**: Allow `{{previousStep.output.field}}` syntax in node data

### 7. Settings Backend Persistence

**API routes needed:**

```
PUT /workspaces/:id/settings  — Persist workspace settings (budget, notifications, env vars, agent config)
GET /workspaces/:id/settings  — Load workspace settings

PUT /projects/:id/settings    — Persist project settings (code style, agent config overrides)
GET /projects/:id/settings    — Load project settings
```

**New table or extend workspace:**

```
workspace_settings
  - workspace_id (PK, FK)
  - default_model_id, default_harness
  - notification_prefs (JSONB)
  - agent_config (JSONB — retries, timeout, cost limit)
  - code_style (text)
  - updated_at
```

---

## Summary of New Tables Needed for Phase 10

| Table                   | Purpose                               | Priority |
| ----------------------- | ------------------------------------- | -------- |
| `workspace_skill`       | Workspace-level reusable instructions | High     |
| `project_skill`         | Project-level skill overrides         | High     |
| `knowledge_document`    | Document storage for knowledge base   | Medium   |
| `knowledge_chunk`       | Vector embeddings for RAG             | Medium   |
| `integration`           | External service connections          | High     |
| `integration_event_log` | Audit trail for integration events    | Medium   |
| `workspace_template`    | Pre-configured workspace setups       | Low      |
| `agent_persona`         | Custom agent configurations           | Medium   |
| `workspace_settings`    | Backend-persisted settings            | High     |

## Implementation Priority

1. **Flow engine completion** — Lots of partial implementations need finishing
2. **Skills system** — Most impactful for agent quality
3. **Settings persistence** — Frontend settings disconnected from backend
4. **External integrations** — Slack first, then Linear/Jira
5. **Agent personas** — Builds on skills system
6. **Knowledge base** — Requires pgvector, more complex infrastructure
7. **Workspace templates** — Nice-to-have, builds on everything above
