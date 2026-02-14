# Database Schema

> Source of truth: `packages/db/src/schema/` (Drizzle ORM, PostgreSQL).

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

    project ||--o{ repository : "has repos"
    project ||--o{ thread : "scopes"
    project ||--o{ task : "scopes"
    project ||--o{ sprint : "has sprints"
    project ||--o{ flow : "has flows"

    thread ||--o{ threadMessage : "has messages"
    thread ||--o{ task : "produces"

    sprint ||--o{ task : "groups"

    flowTemplate ||--o{ flow : "instantiates"
    flow ||--o{ flowRun : "has runs"
    flowRun ||--o{ flowApproval : "requires approvals"
```

## Auth Tables

These tables are managed by Better Auth. Schema defined in `packages/db/src/schema/auth.ts`.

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

## Core Domain Tables

### `workspace`

Top-level organizational unit. Provides client/product isolation.

| Column         | Type      | Constraints           | Notes               |
| -------------- | --------- | --------------------- | ------------------- |
| `id`           | uuid      | PK, default uuid      |                     |
| `name`         | text      | NOT NULL              |                     |
| `slug`         | text      | NOT NULL, UNIQUE      | URL-safe identifier |
| `description`  | text      | nullable              |                     |
| `accent_color` | text      | default `#FF6B2B`     | Fennec Orange       |
| `owner_id`     | text      | FK -> user (CASCADE)  |                     |
| `created_at`   | timestamp | NOT NULL, defaultNow  |                     |
| `updated_at`   | timestamp | NOT NULL, auto-update |                     |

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

| Column                 | Type      | Constraints                  | Notes                                                              |
| ---------------------- | --------- | ---------------------------- | ------------------------------------------------------------------ |
| `id`                   | uuid      | PK, default uuid             |                                                                    |
| `title`                | text      | nullable                     |                                                                    |
| `workspace_id`         | uuid      | FK -> workspace (CASCADE)    |                                                                    |
| `project_id`           | uuid      | FK -> project (SET NULL)     | Optional project scope                                             |
| `type`                 | enum      | NOT NULL, default "freeform" | `meeting_notes` / `brainstorm` / `planning` / `debug` / `freeform` |
| `status`               | enum      | NOT NULL, default "active"   | `active` / `archived`                                              |
| `message_count`        | integer   | NOT NULL, default 0          | Denormalized count                                                 |
| `last_message_preview` | text      | nullable                     | Denormalized preview                                               |
| `created_at`           | timestamp | NOT NULL, defaultNow         |                                                                    |
| `updated_at`           | timestamp | NOT NULL, auto-update        |                                                                    |

**Indexes:** `workspace_id`, `project_id`

### `thread_message`

Individual messages within a thread.

| Column       | Type      | Constraints            | Notes                           |
| ------------ | --------- | ---------------------- | ------------------------------- |
| `id`         | uuid      | PK, default uuid       |                                 |
| `thread_id`  | uuid      | FK -> thread (CASCADE) |                                 |
| `role`       | enum      | NOT NULL               | `user` / `assistant` / `system` |
| `content`    | text      | NOT NULL               |                                 |
| `metadata`   | jsonb     | nullable               | Flexible per-message metadata   |
| `created_at` | timestamp | NOT NULL, defaultNow   |                                 |

**Indexes:** `thread_id`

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
| `dependencies`        | jsonb     | nullable                    | `string[]` of task IDs                                    |
| `error_message`       | text      | nullable                    | Error details if failed                                   |
| `assigned_to`         | text      | nullable                    | Agent or user identifier                                  |
| `cost_estimate`       | numeric   | nullable                    | Estimated cost in USD                                     |
| `actual_cost`         | numeric   | nullable                    | Actual cost after execution                               |
| `created_at`          | timestamp | NOT NULL, defaultNow        |                                                           |
| `updated_at`          | timestamp | NOT NULL, auto-update       |                                                           |

**Indexes:** `workspace_id`, `thread_id`, `project_id`, `sprint_id`, `status`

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

## Enums

| Enum Name               | Values                                                                       |
| ----------------------- | ---------------------------------------------------------------------------- |
| `workspace_member_role` | `owner`, `admin`, `member`                                                   |
| `project_status`        | `active`, `archived`                                                         |
| `thread_status`         | `active`, `archived`                                                         |
| `thread_type`           | `meeting_notes`, `brainstorm`, `planning`, `debug`, `freeform`               |
| `message_role`          | `user`, `assistant`, `system`                                                |
| `task_status`           | `pending`, `queued`, `running`, `completed`, `failed`                        |
| `task_priority`         | `low`, `medium`, `high`, `critical`                                          |
| `sprint_status`         | `planning`, `active`, `completed`                                            |
| `flow_status`           | `active`, `disabled`, `draft`                                                |
| `flow_run_status`       | `running`, `pending_approval`, `approved`, `rejected`, `failed`, `completed` |
| `flow_approval_status`  | `pending`, `approved`, `rejected`                                            |

## Schema Design Patterns

1. **UUIDs everywhere** via `gen_random_uuid()` for all domain tables. Auth tables use text PKs (Better Auth convention).
2. **Cascading deletes** for owned entities: user -> sessions/accounts, workspace -> projects/threads/tasks/sprints, project -> repositories/flows, thread -> messages, flow -> runs -> approvals.
3. **Soft references** with `onDelete: "set null"` for cross-entity optional links: thread -> project, task -> thread/project/sprint.
4. **JSONB for flexible data** -- tags, dependencies, languages, flow config, message metadata.
5. **Denormalized counters/previews** on thread (`message_count`, `last_message_preview`) to avoid joins for list views.
6. **Auto-updating `updated_at`** via Drizzle `$onUpdate(() => new Date())` on all domain tables.
7. **Enum types** for all status/role fields using `pgEnum` for type safety at the database level.
8. **Consistent indexing** -- FK columns are always indexed. Status columns indexed on tables with frequent status-based queries (task, flow, flow_run, flow_approval).

## Future Tables & Schema Extensions

Based on terragon patterns and the Fennec roadmap, the following schema additions will likely be needed:

### Thread Execution Fields

- **Sandbox tracking**: `sandbox_provider`, `sandbox_id`, `sandbox_status`, `sandbox_size` on the `thread` or `task` table to track cloud sandbox state (E2B / Daytona / Docker).
- **Thread status machine**: Expand `thread_status` enum beyond `active`/`archived` to include execution states: `draft`, `queued`, `booting`, `working`, `stopping`, `complete`, `failed`.
- **Agent fields**: `agent` (model name), `agent_version`, `session_id`, `error_message`, `permission_mode` on threads/tasks.
- **Git context**: `github_repo_full_name`, `current_branch_name`, `github_pr_number`, `git_diff`, `git_diff_stats` on threads.

### GitHub Integration Tables

- **`github_pr`**: Track PR state (status, mergeable, checks) linked to threads.
- **`github_check_run`**: Check runs triggered by thread execution.

### Usage & Billing

- **`usage_event`**: Token usage tracking per task/thread (event_type, value, sku, input/output tokens).
- **`subscription`**: Stripe subscription state (plan, status, period).
- **`user_credits` / `user_credit_balance`**: Credit ledger for usage-based billing.

### User Settings & Configuration

- **`user_settings`**: Per-user preferences (sandbox provider, PR defaults, system prompt overrides, agent preferences).
- **`environment`**: Per-user per-repo sandbox configuration (env vars encrypted, MCP config, setup scripts).
- **`agent_provider_credentials`**: Encrypted API keys / OAuth tokens for external AI providers.

### Automations

- **`automation`**: User-defined trigger rules (cron, PR events, GitHub mentions) that spawn threads automatically.

### Collaboration

- **`thread_visibility`**: Per-thread access control (private / link-shared / repo-wide).
- **`thread_read_status`**: Track which threads a user has read (for unread indicators).

### Feature Management

- **`feature_flag`** / **`user_feature_flag`**: Global feature flags with per-user overrides for gradual rollout.

### External Integrations

- **`slack_installation`** / **`slack_account`** / **`slack_settings`**: Slack bot integration for thread creation from Slack.

## Migration Path

As Fennec v2 builds out sandbox execution, daemon, and GitHub features, the following schema migrations will be needed roughly in this order:

### Phase 1: Sandbox Execution

- Add sandbox columns to `task` table: `sandbox_id`, `sandbox_provider` (enum: e2b/daytona/docker/mock), `sandbox_status` (enum: provisioning/booting/running/paused/killed).
- Expand `task_status` enum to include finer-grained execution states if needed.
- Add `started_at`, `completed_at` timestamps to `task`.
- Add `token_usage` (jsonb) to `task` for per-task cost tracking.

### Phase 2: GitHub Integration

- Create `repository` table -- **already done**.
- Create `github_pr` table linking PRs to threads/tasks.
- Add `branch_name`, `pr_number` columns to `task` or `thread`.
- Create `github_check_run` table for CI status tracking.

### Phase 3: Usage & Billing

- Create `usage_event` table for granular token/cost tracking.
- Create `subscription` table for Stripe integration.
- Add `stripe_customer_id` to `user` table.
- Create credit ledger tables if usage-based billing is adopted.

### Phase 4: User Configuration

- Create `user_settings` table for per-user preferences.
- Create `environment` table for per-repo sandbox config with encrypted env vars.
- Create `agent_provider_credentials` table for BYOK (bring your own key) support.

### Phase 5: Automations & Integrations

- Create `automation` table with trigger types (cron, webhook, PR event, GitHub mention).
- Create Slack integration tables if Slack bot is built.
- Create `thread_visibility` and `thread_read_status` for collaboration features.
- Create feature flag tables for gradual rollout.
