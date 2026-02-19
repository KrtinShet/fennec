# 02 — Data Model

> Source of truth: `packages/db/src/schema/` (Drizzle ORM, PostgreSQL).
> Last updated: 2026-02-20

All timestamps use `withTimezone: true`. All domain tables use UUIDs via `gen_random_uuid()`. Auth tables use text PKs (Better Auth convention).

---

## ER Diagram

```mermaid
erDiagram
    user ||--o{ session : "has"
    user ||--o{ account : "has"
    user ||--o{ workspace : "owns"
    user ||--o{ workspaceMember : "membership"

    workspace ||--o{ workspaceMember : "has members"
    workspace ||--o{ project : "contains"
    workspace ||--o{ thread : "contains"
    workspace ||--o{ task : "contains"
    workspace ||--o{ sprint : "contains"
    workspace ||--o{ costEvent : "tracks costs"

    project ||--o{ repository : "has repos"
    project ||--o{ thread : "scopes"
    project ||--o{ task : "scopes"
    project ||--o{ sprint : "has sprints"
    project ||--o{ flow : "has flows"
    project ||--o{ costEvent : "tracks costs"

    thread ||--o{ threadMessage : "has messages"
    thread ||--o{ threadTurn : "has turns"
    thread ||--o{ task : "produces"
    thread ||--o{ costEvent : "tracks costs"

    threadTurn }o--|| threadMessage : "prompt message"

    sprint ||--o{ task : "groups"
    task ||--o{ costEvent : "tracks costs"

    flowTemplate ||--o{ flow : "instantiates"
    flow ||--o{ flowRun : "has runs"
    flowRun ||--o{ flowApproval : "requires approvals"
```

---

## Auth Tables

Managed by Better Auth. Schema: `packages/db/src/schema/auth.ts`.

### `user`

| Column           | Type      | Constraints      | Notes                 |
| ---------------- | --------- | ---------------- | --------------------- |
| `id`             | text      | PK               | Better Auth generated |
| `name`           | text      | NOT NULL         | Display name          |
| `email`          | text      | NOT NULL, UNIQUE | Primary identifier    |
| `email_verified` | boolean   | NOT NULL         |                       |
| `image`          | text      | nullable         | Avatar URL            |
| `created_at`     | timestamp | NOT NULL         |                       |
| `updated_at`     | timestamp | NOT NULL         |                       |

### `session`

| Column       | Type      | Constraints          | Notes         |
| ------------ | --------- | -------------------- | ------------- |
| `id`         | text      | PK                   |               |
| `expires_at` | timestamp | NOT NULL             |               |
| `token`      | text      | NOT NULL, UNIQUE     | Session token |
| `ip_address` | text      | nullable             |               |
| `user_agent` | text      | nullable             |               |
| `user_id`    | text      | FK -> user (CASCADE) |               |
| `created_at` | timestamp | NOT NULL             |               |
| `updated_at` | timestamp | NOT NULL             |               |

### `account`

OAuth account links (GitHub primarily).

| Column                     | Type      | Constraints          | Notes              |
| -------------------------- | --------- | -------------------- | ------------------ |
| `id`                       | text      | PK                   |                    |
| `account_id`               | text      | NOT NULL             | Provider's user ID |
| `provider_id`              | text      | NOT NULL             | e.g. "github"      |
| `user_id`                  | text      | FK -> user (CASCADE) |                    |
| `access_token`             | text      | nullable             |                    |
| `refresh_token`            | text      | nullable             |                    |
| `id_token`                 | text      | nullable             |                    |
| `access_token_expires_at`  | timestamp | nullable             |                    |
| `refresh_token_expires_at` | timestamp | nullable             |                    |
| `scope`                    | text      | nullable             |                    |
| `password`                 | text      | nullable             | For email/password |
| `created_at`               | timestamp | NOT NULL             |                    |
| `updated_at`               | timestamp | NOT NULL             |                    |

### `verification`

Better Auth verification tokens (email verification, password reset).

| Column       | Type      | Constraints | Notes |
| ------------ | --------- | ----------- | ----- |
| `id`         | text      | PK          |       |
| `identifier` | text      | NOT NULL    |       |
| `value`      | text      | NOT NULL    |       |
| `expires_at` | timestamp | NOT NULL    |       |
| `created_at` | timestamp | nullable    |       |
| `updated_at` | timestamp | nullable    |       |

---

## Core Domain Tables

### `workspace`

Top-level organizational unit. Provides client/product isolation.

| Column                  | Type          | Constraints           | Notes                    |
| ----------------------- | ------------- | --------------------- | ------------------------ |
| `id`                    | uuid          | PK, default uuid      |                          |
| `name`                  | text          | NOT NULL              |                          |
| `slug`                  | text          | NOT NULL, UNIQUE      | URL-safe identifier      |
| `description`           | text          | nullable              |                          |
| `accent_color`          | text          | default `#FF6B2B`     | Fennec Orange            |
| `owner_id`              | text          | FK -> user (CASCADE)  |                          |
| `budget_daily_usd`      | numeric(10,2) | nullable              | Daily spend limit        |
| `budget_weekly_usd`     | numeric(10,2) | nullable              | Weekly spend limit       |
| `budget_monthly_usd`    | numeric(10,2) | nullable              | Monthly spend limit      |
| `budget_hard_stop`      | boolean       | default false         | Stop execution on limit  |
| `budget_auto_downgrade` | boolean       | default false         | Downgrade model on limit |
| `created_at`            | timestamp     | NOT NULL, defaultNow  |                          |
| `updated_at`            | timestamp     | NOT NULL, auto-update |                          |

### `workspace_member`

Join table for workspace membership with role-based access.

| Column         | Type      | Constraints                | Notes                        |
| -------------- | --------- | -------------------------- | ---------------------------- |
| `id`           | uuid      | PK, default uuid           |                              |
| `workspace_id` | uuid      | FK -> workspace (CASCADE)  |                              |
| `user_id`      | text      | FK -> user (CASCADE)       |                              |
| `role`         | enum      | NOT NULL, default "member" | `owner` / `admin` / `member` |
| `created_at`   | timestamp | NOT NULL, defaultNow       |                              |

**Indexes:** `workspace_id`, `user_id`
**Unique constraint:** `(workspace_id, user_id)` — prevents duplicate membership

### `project`

A project within a workspace. Scopes threads, tasks, sprints, flows, and repositories.

| Column         | Type      | Constraints                | Notes                 |
| -------------- | --------- | -------------------------- | --------------------- |
| `id`           | uuid      | PK, default uuid           |                       |
| `name`         | text      | NOT NULL                   |                       |
| `description`  | text      | nullable                   |                       |
| `status`       | enum      | NOT NULL, default "active" | `active` / `archived` |
| `workspace_id` | uuid      | FK -> workspace (CASCADE)  |                       |
| `created_at`   | timestamp | NOT NULL, defaultNow       |                       |
| `updated_at`   | timestamp | NOT NULL, auto-update      |                       |

**Indexes:** `workspace_id`

### `repository`

GitHub repositories linked to a project.

| Column           | Type      | Constraints                | Notes           |
| ---------------- | --------- | -------------------------- | --------------- |
| `id`             | uuid      | PK, default uuid           |                 |
| `project_id`     | uuid      | FK -> project (CASCADE)    |                 |
| `url`            | text      | NOT NULL                   | Full GitHub URL |
| `owner`          | text      | nullable                   | GitHub org/user |
| `name`           | text      | NOT NULL                   | Repo name       |
| `default_branch` | text      | default "main"             |                 |
| `label`          | text      | nullable                   | Display label   |
| `languages`      | jsonb     | nullable                   | `string[]`      |
| `last_commit`    | text      | nullable                   | SHA             |
| `last_commit_at` | timestamp | nullable                   |                 |
| `status`         | text      | NOT NULL, default "active" |                 |
| `created_at`     | timestamp | NOT NULL, defaultNow       |                 |
| `updated_at`     | timestamp | NOT NULL, auto-update      |                 |

**Indexes:** `project_id`

### `thread`

The universal entry point. Conversations become structured work executed by agents.

| Column                 | Type      | Constraints                  | Notes                                                                                  |
| ---------------------- | --------- | ---------------------------- | -------------------------------------------------------------------------------------- |
| `id`                   | uuid      | PK, default uuid             |                                                                                        |
| `title`                | text      | nullable                     |                                                                                        |
| `workspace_id`         | uuid      | FK -> workspace (CASCADE)    |                                                                                        |
| `project_id`           | uuid      | FK -> project (SET NULL)     | Optional project scope                                                                 |
| `type`                 | enum      | NOT NULL, default "freeform" | `meeting_notes` / `brainstorm` / `planning` / `debug` / `freeform`                     |
| `agent_type`           | enum      | nullable                     | `claude` / `gemini` / `codex` / `amp` / `opencode`                                     |
| `agent_model`          | text      | nullable                     | Model identifier (e.g. "sonnet", "opus")                                               |
| `status`               | enum      | NOT NULL, default "active"   | `active` / `working` / `awaiting_input` / `complete` / `archived` / `locked`           |
| `message_count`        | integer   | NOT NULL, default 0          | Denormalized count                                                                     |
| `last_message_preview` | text      | nullable                     | Denormalized preview                                                                   |
| `sandbox_id`           | text      | nullable                     | Cloud sandbox identifier                                                               |
| `sandbox_provider`     | enum      | nullable                     | `e2b` / `docker` / `daytona` / `mock`                                                  |
| `sandbox_status`       | enum      | nullable                     | `provisioning` / `booting` / `running` / `paused` / `hibernated` / `stopped` / `error` |
| `booting_substatus`    | text      | nullable                     | Detailed boot progress (e.g. "cloning repo")                                           |
| `session_id`           | text      | nullable                     | Claude CLI session ID for `--resume`                                                   |
| `daemon_token`         | text      | nullable                     | Auth token for daemon -> API communication                                             |
| `locked_by`            | text      | FK -> user (SET NULL)        | Lock owner (user ID or task ID)                                                        |
| `lock_type`            | enum      | nullable                     | `local` / `cloud`                                                                      |
| `locked_at`            | timestamp | nullable                     |                                                                                        |
| `diff_files_changed`   | integer   | nullable                     | Git diff stats                                                                         |
| `diff_insertions`      | integer   | nullable                     |                                                                                        |
| `diff_deletions`       | integer   | nullable                     |                                                                                        |
| `created_at`           | timestamp | NOT NULL, defaultNow         |                                                                                        |
| `updated_at`           | timestamp | NOT NULL, auto-update        |                                                                                        |

**Indexes:** `workspace_id`, `project_id`, `locked_by`

### `thread_message`

Individual messages within a thread.

| Column             | Type      | Constraints             | Notes                                                 |
| ------------------ | --------- | ----------------------- | ----------------------------------------------------- |
| `id`               | uuid      | PK, default uuid        |                                                       |
| `thread_id`        | uuid      | FK -> thread (CASCADE)  |                                                       |
| `role`             | enum      | NOT NULL                | `user` / `assistant` / `system`                       |
| `content`          | text      | NOT NULL                |                                                       |
| `metadata`         | jsonb     | nullable                | `dedupKey`, `queued`, `dispatched`, `messageId`, etc. |
| `source`           | enum      | NOT NULL, default "web" | `web` / `cloud` / `local` / `system`                  |
| `agent_session_id` | text      | nullable                | Which Claude Code session produced this message       |
| `created_at`       | timestamp | NOT NULL, defaultNow    |                                                       |

**Indexes:** `thread_id`

### `thread_turn`

Represents a single agent execution turn within a thread. Created when user sends a message, completed when agent finishes.

| Column              | Type      | Constraints                   | Notes                                             |
| ------------------- | --------- | ----------------------------- | ------------------------------------------------- |
| `id`                | uuid      | PK, default uuid              |                                                   |
| `thread_id`         | uuid      | FK -> thread (CASCADE)        |                                                   |
| `status`            | enum      | NOT NULL, default "pending"   | `pending` / `processing` / `completed` / `failed` |
| `prompt_message_id` | uuid      | FK -> threadMessage (CASCADE) | The user message that triggered this turn         |
| `permission_mode`   | enum      | NOT NULL, default "plan"      | `plan` / `full`                                   |
| `model`             | text      | NOT NULL, default "sonnet"    | Agent model to use                                |
| `retry_count`       | integer   | NOT NULL, default 0           |                                                   |
| `retry_after`       | timestamp | nullable                      | Backoff timestamp for retries                     |
| `error_message`     | text      | nullable                      | Error details if failed                           |
| `failed_at`         | timestamp | nullable                      |                                                   |
| `created_at`        | timestamp | NOT NULL, defaultNow          |                                                   |
| `updated_at`        | timestamp | NOT NULL, auto-update         |                                                   |

**Indexes:** `thread_id`, `status`

### `task`

An executable unit of work, typically produced from a thread conversation.

| Column                | Type      | Constraints                 | Notes                                                     |
| --------------------- | --------- | --------------------------- | --------------------------------------------------------- |
| `id`                  | uuid      | PK, default uuid            |                                                           |
| `title`               | text      | NOT NULL                    |                                                           |
| `description`         | text      | nullable                    |                                                           |
| `status`              | enum      | NOT NULL, default "pending" | `pending` / `queued` / `running` / `completed` / `failed` |
| `priority`            | enum      | NOT NULL, default "medium"  | `low` / `medium` / `high` / `critical`                    |
| `workspace_id`        | uuid      | FK -> workspace (CASCADE)   |                                                           |
| `thread_id`           | uuid      | FK -> thread (SET NULL)     | Originating thread                                        |
| `project_id`          | uuid      | FK -> project (SET NULL)    |                                                           |
| `sprint_id`           | uuid      | FK -> sprint (SET NULL)     | Optional sprint grouping                                  |
| `agent_model`         | text      | nullable                    | Which AI model to use                                     |
| `acceptance_criteria` | text      | nullable                    |                                                           |
| `tags`                | jsonb     | nullable                    | `string[]`                                                |
| `dependencies`        | jsonb     | nullable                    | `string[]` of task IDs for cascade                        |
| `retry_count`         | integer   | NOT NULL, default 0         |                                                           |
| `retry_after`         | timestamp | nullable                    | Backoff timestamp for retries                             |
| `error_message`       | text      | nullable                    | Error details if failed                                   |
| `failed_at`           | timestamp | nullable                    |                                                           |
| `assigned_to`         | text      | nullable                    | Agent or user identifier                                  |
| `cost_estimate`       | numeric   | nullable                    | Estimated cost in USD                                     |
| `actual_cost`         | numeric   | nullable                    | Actual cost after execution                               |
| `created_at`          | timestamp | NOT NULL, defaultNow        |                                                           |
| `updated_at`          | timestamp | NOT NULL, auto-update       |                                                           |

**Indexes:** `workspace_id`, `thread_id`, `project_id`, `sprint_id`, `status`

### `cost_event`

Tracks token usage and cost per agent execution.

| Column          | Type          | Constraints               | Notes                                 |
| --------------- | ------------- | ------------------------- | ------------------------------------- |
| `id`            | uuid          | PK, default uuid          |                                       |
| `workspace_id`  | uuid          | FK -> workspace (CASCADE) |                                       |
| `project_id`    | uuid          | FK -> project (CASCADE)   |                                       |
| `task_id`       | uuid          | FK -> task (SET NULL)     | nullable                              |
| `thread_id`     | uuid          | FK -> thread (SET NULL)   | nullable                              |
| `type`          | text          | NOT NULL                  | e.g. "worker", "api"                  |
| `model`         | text          | nullable                  | Agent model used                      |
| `input_tokens`  | integer       | NOT NULL, default 0       |                                       |
| `output_tokens` | integer       | NOT NULL, default 0       |                                       |
| `amount_usd`    | numeric(10,2) | NOT NULL                  | Cost in USD                           |
| `metadata`      | jsonb         | nullable                  | `{ duration_ms, num_turns, subtype }` |
| `created_at`    | timestamp     | NOT NULL, defaultNow      |                                       |

**Indexes:** `workspace_id`, `project_id`, `task_id`, `thread_id`, `(workspace_id, created_at)` (composite)

### `sprint`

Time-boxed grouping of tasks within a project.

| Column         | Type      | Constraints                  | Notes                               |
| -------------- | --------- | ---------------------------- | ----------------------------------- |
| `id`           | uuid      | PK, default uuid             |                                     |
| `name`         | text      | NOT NULL                     |                                     |
| `goal`         | text      | nullable                     | Sprint goal                         |
| `description`  | text      | nullable                     |                                     |
| `status`       | enum      | NOT NULL, default "planning" | `planning` / `active` / `completed` |
| `workspace_id` | uuid      | FK -> workspace (CASCADE)    |                                     |
| `project_id`   | uuid      | FK -> project (CASCADE)      |                                     |
| `start_date`   | timestamp | nullable                     |                                     |
| `end_date`     | timestamp | nullable                     |                                     |
| `created_at`   | timestamp | NOT NULL, defaultNow         |                                     |
| `updated_at`   | timestamp | NOT NULL, auto-update        |                                     |

**Indexes:** `workspace_id`, `project_id`

---

## Flow / Automation Tables

### `flow_template`

Reusable flow blueprints.

| Column        | Type      | Constraints           | Notes               |
| ------------- | --------- | --------------------- | ------------------- |
| `id`          | uuid      | PK, default uuid      |                     |
| `name`        | text      | NOT NULL              |                     |
| `description` | text      | nullable              |                     |
| `category`    | text      | NOT NULL              |                     |
| `config`      | jsonb     | nullable              | Template definition |
| `created_at`  | timestamp | NOT NULL, defaultNow  |                     |
| `updated_at`  | timestamp | NOT NULL, auto-update |                     |

### `flow`

An instantiated automation flow within a project.

| Column        | Type      | Constraints                    | Notes                           |
| ------------- | --------- | ------------------------------ | ------------------------------- |
| `id`          | uuid      | PK, default uuid               |                                 |
| `name`        | text      | NOT NULL                       |                                 |
| `description` | text      | nullable                       |                                 |
| `project_id`  | uuid      | FK -> project (CASCADE)        |                                 |
| `template_id` | uuid      | FK -> flow_template (SET NULL) | Source template                 |
| `config`      | jsonb     | nullable                       | Runtime configuration           |
| `status`      | enum      | NOT NULL, default "draft"      | `active` / `disabled` / `draft` |
| `created_at`  | timestamp | NOT NULL, defaultNow           |                                 |
| `updated_at`  | timestamp | NOT NULL, auto-update          |                                 |

**Indexes:** `project_id`, `template_id`, `status`

### `flow_run`

A single execution of a flow.

| Column         | Type      | Constraints                 | Notes                                                                             |
| -------------- | --------- | --------------------------- | --------------------------------------------------------------------------------- |
| `id`           | uuid      | PK, default uuid            |                                                                                   |
| `flow_id`      | uuid      | FK -> flow (CASCADE)        |                                                                                   |
| `status`       | enum      | NOT NULL, default "running" | `running` / `pending_approval` / `approved` / `rejected` / `failed` / `completed` |
| `input`        | jsonb     | nullable                    | Run input payload                                                                 |
| `output`       | jsonb     | nullable                    | Run output/result                                                                 |
| `started_at`   | timestamp | NOT NULL, defaultNow        |                                                                                   |
| `completed_at` | timestamp | nullable                    |                                                                                   |
| `created_at`   | timestamp | NOT NULL, defaultNow        |                                                                                   |
| `updated_at`   | timestamp | NOT NULL, auto-update       |                                                                                   |

**Indexes:** `flow_id`, `status`

### `flow_approval`

Human-in-the-loop approval gates within a flow run.

| Column        | Type      | Constraints                 | Notes                               |
| ------------- | --------- | --------------------------- | ----------------------------------- |
| `id`          | uuid      | PK, default uuid            |                                     |
| `flow_run_id` | uuid      | FK -> flow_run (CASCADE)    |                                     |
| `status`      | enum      | NOT NULL, default "pending" | `pending` / `approved` / `rejected` |
| `approved_by` | text      | nullable                    | User who approved/rejected          |
| `comment`     | text      | nullable                    |                                     |
| `created_at`  | timestamp | NOT NULL, defaultNow        |                                     |
| `updated_at`  | timestamp | NOT NULL, auto-update       |                                     |

**Indexes:** `flow_run_id`, `status`

---

## Enums

| Enum Name               | Values                                                                           |
| ----------------------- | -------------------------------------------------------------------------------- |
| `workspace_member_role` | `owner`, `admin`, `member`                                                       |
| `project_status`        | `active`, `archived`                                                             |
| `thread_status`         | `active`, `working`, `awaiting_input`, `complete`, `archived`, `locked`          |
| `thread_type`           | `meeting_notes`, `brainstorm`, `planning`, `debug`, `freeform`                   |
| `agent_type`            | `claude`, `gemini`, `codex`, `amp`, `opencode`                                   |
| `message_role`          | `user`, `assistant`, `system`                                                    |
| `message_source`        | `web`, `cloud`, `local`, `system`                                                |
| `sandbox_provider`      | `e2b`, `docker`, `daytona`, `mock`                                               |
| `sandbox_status`        | `provisioning`, `booting`, `running`, `paused`, `hibernated`, `stopped`, `error` |
| `lock_type`             | `local`, `cloud`                                                                 |
| `turn_status`           | `pending`, `processing`, `completed`, `failed`                                   |
| `permission_mode`       | `plan`, `full`                                                                   |
| `task_status`           | `pending`, `queued`, `running`, `completed`, `failed`                            |
| `task_priority`         | `low`, `medium`, `high`, `critical`                                              |
| `sprint_status`         | `planning`, `active`, `completed`                                                |
| `flow_status`           | `active`, `disabled`, `draft`                                                    |
| `flow_run_status`       | `running`, `pending_approval`, `approved`, `rejected`, `failed`, `completed`     |
| `flow_approval_status`  | `pending`, `approved`, `rejected`                                                |
| `sync_direction`        | `pull`, `push`                                                                   |

---

## Schema Design Patterns

1. **UUIDs everywhere** via `gen_random_uuid()` for all domain tables. Auth tables use text PKs (Better Auth convention).
2. **Cascading deletes** for owned entities: user -> sessions/accounts, workspace -> projects/threads/tasks/sprints, project -> repositories/flows, thread -> messages/turns, flow -> runs -> approvals.
3. **Soft references** with `onDelete: "set null"` for cross-entity optional links: thread -> project, task -> thread/project/sprint, costEvent -> task/thread.
4. **JSONB for flexible data** — tags, dependencies, languages, flow config, message metadata.
5. **Denormalized counters/previews** on thread (`message_count`, `last_message_preview`) to avoid joins for list views.
6. **Auto-updating `updated_at`** via Drizzle `$onUpdate(() => new Date())` on all domain tables.
7. **Enum types** for all status/role fields using `pgEnum` for type safety at the database level.
8. **Consistent indexing** — FK columns are always indexed. Status columns indexed on tables with frequent status-based queries (task, thread_turn, flow, flow_run, flow_approval).
9. **All timestamps use `withTimezone: true`** — consistent timezone handling across all tables.
10. **Unique constraints** — `workspace_member(workspace_id, user_id)` prevents duplicate membership. `workspace.slug` is unique globally.

---

## Additional Schema Files

The schema directory (`packages/db/src/schema/`) also contains tables for:

- `activity_event` — Activity feed events
- `session_sync` — CLI pull/push audit trail
- `onboarding` — User onboarding state

These tables support supplementary features and follow the same design patterns documented above.

---

## Future Tables (Planned)

### GitHub Integration

- **`github_pr`**: Track PR state (status, mergeable, checks) linked to threads
- **`github_check_run`**: Check runs triggered by thread execution

### Session Sync

- **`session_sync`** (extended): Full audit trail for CLI pull/push with diff tracking

### Collaboration

- **`thread_visibility`**: Per-thread access control (private / link-shared / repo-wide)
- **`thread_read_status`**: Track which threads a user has read (for unread indicators)

### External Integrations

- **`slack_installation`** / **`slack_account`** / **`slack_settings`**: Slack bot integration for thread creation from Slack

---

## Phase 12 Evolution (v3): Schema Changes

> Status: Planned (Phase 12 / E38 — Thread & Execution Context Separation)

### Motivation

The v2 `thread` table conflates conversation state (title, messages, status) with execution state (sandbox, session, daemon token, lock). v3 separates these concerns into distinct tables for cleaner queries, independent lifecycle management, and better scalability.

### New Tables

#### `conversation`

Replaces the conversation-state portion of `thread`. Owns the user-visible chat history; has no knowledge of sandboxes or execution.

| Column                 | Type      | Constraints                  | Notes                                                              |
| ---------------------- | --------- | ---------------------------- | ------------------------------------------------------------------ |
| `id`                   | uuid      | PK, default uuid             |                                                                    |
| `workspace_id`         | uuid      | FK -> workspace (CASCADE)    |                                                                    |
| `project_id`           | uuid      | FK -> project (SET NULL)     | Optional project scope                                             |
| `title`                | text      | nullable                     | Display title                                                      |
| `type`                 | enum      | NOT NULL, default "freeform" | `freeform` / `planning` / `debug` / `brainstorm` / `meeting_notes` |
| `status`               | enum      | NOT NULL, default "active"   | `active` / `awaiting_input` / `complete` / `archived`              |
| `agent_type`           | enum      | nullable                     | Default agent type for this conversation                           |
| `agent_model`          | text      | nullable                     | Default model for this conversation                                |
| `message_count`        | integer   | NOT NULL, default 0          | Denormalized count                                                 |
| `last_message_preview` | text      | nullable                     | Denormalized preview                                               |
| `created_at`           | timestamp | NOT NULL, defaultNow         |                                                                    |
| `updated_at`           | timestamp | NOT NULL, auto-update        |                                                                    |

**Indexes:** `workspace_id`, `project_id`, `status`

Note: `thread` table is not dropped — it is migrated. v3 introduces `conversation` as the new name, and `thread` becomes a view or alias during the transition period.

#### `execution_context`

Owns all execution state: sandbox lifecycle, agent session, locking, daemon credentials. Created per turn (or per task execution).

| Column             | Type      | Constraints                  | Notes                                                                       |
| ------------------ | --------- | ---------------------------- | --------------------------------------------------------------------------- |
| `id`               | uuid      | PK, default uuid             |                                                                             |
| `workspace_id`     | uuid      | FK -> workspace (CASCADE)    |                                                                             |
| `conversation_id`  | uuid      | FK -> conversation (CASCADE) | Which conversation triggered this execution                                 |
| `turn_id`          | uuid      | FK -> thread_turn (SET NULL) | Which turn (if conversational)                                              |
| `task_id`          | uuid      | FK -> task (SET NULL)        | Which task (if task-based)                                                  |
| `status`           | enum      | NOT NULL, default "pending"  | `pending` / `provisioning` / `running` / `completed` / `failed` / `stopped` |
| `agent_type`       | enum      | NOT NULL                     | Which agent ran this execution                                              |
| `agent_model`      | text      | NOT NULL                     | Which model                                                                 |
| `session_id`       | text      | nullable                     | Agent CLI session ID for `--resume`                                         |
| `sandbox_id`       | text      | nullable                     | Cloud sandbox identifier                                                    |
| `sandbox_provider` | enum      | nullable                     | `e2b` / `docker` / `daytona` / `mock`                                       |
| `sandbox_status`   | enum      | nullable                     | Sandbox lifecycle status                                                    |
| `daemon_token`     | text      | nullable                     | Short-lived JWT for daemon gateway authentication                           |
| `locked_by`        | text      | nullable                     | Process ID or request ID holding execution lock                             |
| `locked_at`        | timestamp | nullable                     |                                                                             |
| `lock_expires_at`  | timestamp | nullable                     | Auto-expires stale locks                                                    |
| `input_tokens`     | integer   | nullable                     | Tokens consumed (populated on completion)                                   |
| `output_tokens`    | integer   | nullable                     | Tokens produced                                                             |
| `cost_usd`         | numeric   | nullable                     | Cost attributed to this execution                                           |
| `error_message`    | text      | nullable                     | Error details if failed                                                     |
| `started_at`       | timestamp | nullable                     | When execution actually began (not when it was requested)                   |
| `completed_at`     | timestamp | nullable                     |                                                                             |
| `created_at`       | timestamp | NOT NULL, defaultNow         |                                                                             |
| `updated_at`       | timestamp | NOT NULL, auto-update        |                                                                             |

**Indexes:** `workspace_id`, `conversation_id`, `task_id`, `status`, `sandbox_id`

#### `conversation_execution`

Junction table linking conversations to execution contexts. Enables future optimization where one sandbox serves multiple conversations (shared context).

| Column                 | Type      | Constraints                       | Notes                |
| ---------------------- | --------- | --------------------------------- | -------------------- |
| `id`                   | uuid      | PK, default uuid                  |                      |
| `conversation_id`      | uuid      | FK -> conversation (CASCADE)      |                      |
| `execution_context_id` | uuid      | FK -> execution_context (CASCADE) |                      |
| `role`                 | enum      | NOT NULL, default "primary"       | `primary` / `shared` |
| `created_at`           | timestamp | NOT NULL, defaultNow              |                      |

**Unique constraint:** `(conversation_id, execution_context_id)`
**Indexes:** `conversation_id`, `execution_context_id`

#### `event_log`

Append-only audit log of all system events (pg LISTEN/NOTIFY audit trail). Enables replaying events, debugging, and compliance.

| Column                 | Type      | Constraints                          | Notes                                                       |
| ---------------------- | --------- | ------------------------------------ | ----------------------------------------------------------- |
| `id`                   | uuid      | PK, default uuid                     |                                                             |
| `channel`              | text      | NOT NULL                             | pg notify channel name (e.g. `execution_event`)             |
| `event_type`           | text      | NOT NULL                             | Type discriminator (e.g. `assistant_text`, `turn_complete`) |
| `payload`              | jsonb     | NOT NULL                             | Full event payload                                          |
| `workspace_id`         | uuid      | nullable, FK -> workspace (SET NULL) | For workspace-scoped events                                 |
| `execution_context_id` | uuid      | nullable, FK -> execution_context    | For execution-scoped events                                 |
| `conversation_id`      | uuid      | nullable, FK -> conversation         | For conversation-scoped events                              |
| `task_id`              | uuid      | nullable, FK -> task                 | For task-scoped events                                      |
| `created_at`           | timestamp | NOT NULL, defaultNow                 | Event timestamp                                             |

**Indexes:** `channel`, `event_type`, `workspace_id`, `execution_context_id`, `(workspace_id, created_at)` composite
**Retention:** Events older than 90 days can be archived or purged (configurable)

Note: `event_log` is write-only from the application's perspective. The pg LISTEN/NOTIFY system delivers events in real-time; `event_log` is a durability layer for debugging and replay.

### Migration Strategy: thread --> conversation + execution_context

**Step 1 (backwards-compatible):** Create `conversation`, `execution_context`, `conversation_execution` tables. New records write to both old and new tables.

**Step 2 (backfill):** Migrate existing `thread` records:

- For each `thread`: INSERT INTO `conversation` (conversation columns), INSERT INTO `execution_context` (execution columns), INSERT INTO `conversation_execution` (junction)
- Link existing `thread_message` --> `conversation_message` (rename + FK update)
- Link existing `thread_turn` --> updated with `execution_context_id`

**Step 3 (cut-over):** Routes, services, and the frontend switch to reading from `conversation` + `execution_context`. Old `thread` table becomes a view: `CREATE VIEW thread AS SELECT ...` (compatibility shim).

**Step 4 (cleanup):** Remove the `thread` view and any remaining legacy references.

### Updated ER Diagram (v3)

```mermaid
erDiagram
    user ||--o{ conversation : "participates"
    workspace ||--o{ conversation : "contains"
    workspace ||--o{ execution_context : "contains"

    conversation ||--o{ conversation_message : "has messages"
    conversation ||--o{ thread_turn : "has turns"
    conversation ||--o{ conversation_execution : "linked to"

    execution_context ||--o{ conversation_execution : "linked to"
    execution_context ||--o{ event_log : "produces events"

    thread_turn }o--|| conversation_message : "triggered by"
    thread_turn }o--o| execution_context : "runs in"

    task }o--o| execution_context : "runs in"
    task ||--o{ event_log : "produces events"
```
