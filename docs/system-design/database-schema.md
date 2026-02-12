# Database Schema

> Reverse-engineered from `packages/shared/src/db/schema.ts` (Drizzle ORM, PostgreSQL).

## ER Diagram

```mermaid
erDiagram
    user ||--o{ session : "has"
    user ||--o{ account : "has"
    user ||--o{ thread : "creates"
    user ||--o{ threadChat : "creates"
    user ||--o{ subscription : "subscribes"
    user ||--o{ apikey : "has"
    user ||--o{ userSettings : "has one"
    user ||--o{ userFlags : "has one"
    user ||--o{ environment : "has per-repo"
    user ||--o{ feedback : "submits"
    user ||--o{ userCredits : "earns"
    user ||--o{ usageEvents : "generates"
    user ||--o{ automations : "creates"
    user ||--o{ agentProviderCredentials : "stores"
    user ||--o{ slackAccount : "links"
    user ||--o{ threadReadStatus : "tracks"

    thread ||--o{ threadChat : "has many"
    thread ||--o{ githubPR : "links to"
    thread ||--o{ githubCheckRun : "has"
    thread ||--o{ threadVisibility : "has"
    thread ||--o{ threadReadStatus : "has"
    thread ||--o{ claudeSessionCheckpoints : "stores"
    thread }o--o| automations : "triggered by"
    thread }o--o| thread : "parent (self-ref)"

    featureFlags ||--o{ userFeatureFlags : "overrides per user"
    accessCodes ||--o{ reengagementEmails : "used in"
```

## Core Tables

### `user`

The central user entity. Extended by Better Auth with admin plugin fields.

| Column                                  | Type        | Notes                        |
| --------------------------------------- | ----------- | ---------------------------- |
| `id`                                    | text PK     | Better Auth generated        |
| `name`                                  | text        | Display name                 |
| `email`                                 | text UNIQUE | Primary identifier           |
| `email_verified`                        | boolean     |                              |
| `image`                                 | text?       | Avatar URL                   |
| `role`                                  | text?       | Admin plugin: "admin" etc    |
| `banned` / `ban_reason` / `ban_expires` |             | Admin ban management         |
| `shadow_banned`                         | boolean     | Rate-limits without blocking |
| `stripe_customer_id`                    | text?       | Stripe integration           |
| `signup_trial_plan`                     | text?       | Trial tier tracking          |

### `session`

Better Auth session management.

| Column            | Type         | Notes               |
| ----------------- | ------------ | ------------------- |
| `id`              | text PK      |                     |
| `token`           | text UNIQUE  | Session token       |
| `expires_at`      | timestamp    | 60-day sessions     |
| `user_id`         | text FK→user |                     |
| `impersonated_by` | text?        | Admin impersonation |

### `account`

OAuth account links (GitHub primarily). Tokens are **encrypted at rest**.

| Column          | Type         | Notes              |
| --------------- | ------------ | ------------------ |
| `id`            | text PK      |                    |
| `account_id`    | text         | Provider's user ID |
| `provider_id`   | text         | "github"           |
| `user_id`       | text FK→user |                    |
| `access_token`  | text?        | **Encrypted**      |
| `refresh_token` | text?        | **Encrypted**      |

### `thread`

The core work unit — represents a coding task assigned to an AI agent.

| Column                  | Type                   | Notes                                                        |
| ----------------------- | ---------------------- | ------------------------------------------------------------ |
| `id`                    | text PK (uuid)         |                                                              |
| `user_id`               | text FK→user           | Owner                                                        |
| `name`                  | text?                  | Auto-generated thread name                                   |
| `github_repo_full_name` | text                   | e.g. "owner/repo"                                            |
| `repo_base_branch_name` | text                   | Base branch for work                                         |
| `current_branch_name`   | text?                  | Working branch                                               |
| `github_pr_number`      | integer?               | Linked PR                                                    |
| `github_issue_number`   | integer?               | Linked issue                                                 |
| `codesandbox_id`        | text?                  | Sandbox identifier                                           |
| `sandbox_provider`      | text                   | "e2b" / "daytona" / "docker" / "mock"                        |
| `sandbox_size`          | text?                  | "small" / "large"                                            |
| `sandbox_status`        | text?                  | "provisioning" / "booting" / "running" / "paused" / "killed" |
| `booting_substatus`     | text?                  | Granular boot progress                                       |
| `git_diff`              | text?                  | Current diff                                                 |
| `git_diff_stats`        | jsonb?                 | `{files, additions, deletions}`                              |
| `archived`              | boolean                |                                                              |
| `automation_id`         | text? FK→automations   | If triggered by automation                                   |
| `parent_thread_id`      | text? FK→thread (self) | For sub-threads                                              |
| `parent_tool_id`        | text?                  | Tool use that spawned sub-thread                             |
| `version`               | integer                | 0=single-chat, 1=multi-chat                                  |
| `agent`                 | text                   | "claudeCode" / "gemini" / "amp" / "codex" / "opencode"       |
| `agent_version`         | integer                |                                                              |
| `status`                | text                   | Thread state machine (see below)                             |
| `messages`              | jsonb?                 | Chat messages (DBMessage[])                                  |
| `queued_messages`       | jsonb?                 | Pending user messages                                        |
| `session_id`            | text?                  | Claude session ID                                            |
| `error_message`         | text?                  | Error type if failed                                         |
| `permission_mode`       | text?                  | "allowAll" / "plan"                                          |
| `schedule_at`           | timestamp?             | Scheduled execution                                          |
| `context_length`        | integer?               | Token usage tracking                                         |
| `source_type`           | text?                  | "www" / "cli" / "github-mention" / "slack-mention" / etc     |
| `source_metadata`       | jsonb?                 | Source-specific metadata                                     |

**Thread Status State Machine:**

```
draft → scheduled → queued → queued-tasks-concurrency
                           → queued-sandbox-creation-rate-limit
                           → queued-agent-rate-limit
                  → booting → working → working-error
                                      → working-done → checkpointing → complete
                             → stopping → complete
```

**Indexes:** user_id, user_id+created_at, user_id+updated_at, user_id+status, parent_thread_id, github_repo+pr_number, schedule_at+status, source_type

### `thread_chat`

Multi-chat support within a thread (v1 threads). Shares the same sandbox/branch.

| Column                     | Type           | Notes                        |
| -------------------------- | -------------- | ---------------------------- |
| `id`                       | text PK (uuid) |                              |
| `user_id`                  | text FK→user   |                              |
| `thread_id`                | text FK→thread |                              |
| `title`                    | text?          | Chat title                   |
| Same chat fields as thread |                | agent, status, messages, etc |

### `thread_visibility`

Controls who can see a thread.

| Column       | Type                  | Notes                       |
| ------------ | --------------------- | --------------------------- |
| `thread_id`  | text FK→thread UNIQUE |                             |
| `visibility` | text                  | "private" / "link" / "repo" |

### `github_pr`

Tracks GitHub PR state linked to threads.

| Column            | Type            | Notes                                      |
| ----------------- | --------------- | ------------------------------------------ |
| `repo_full_name`  | text            |                                            |
| `number`          | integer         | PR number                                  |
| `status`          | text            | "draft" / "open" / "closed" / "merged"     |
| `mergeable_state` | text            | "clean" / "dirty" / "blocked" / "unknown"  |
| `checks_status`   | text            | "none" / "pending" / "success" / "failure" |
| `thread_id`       | text? FK→thread |                                            |

**Unique:** (repo_full_name, number)

### `github_check_run`

GitHub check runs triggered by threads.

### `user_settings`

Per-user configuration (one row per user).

| Column                      | Type    | Notes                            |
| --------------------------- | ------- | -------------------------------- |
| `auto_create_draft_prs`     | boolean | Default: true                    |
| `auto_archive_merged_prs`   | boolean | Default: true                    |
| `branch_name_prefix`        | text    | Default: "terragon/"             |
| `pr_type`                   | text    | "draft" / "ready"                |
| `sandbox_provider`          | text    | "e2b" / "daytona" / "default"    |
| `sandbox_size`              | text?   |                                  |
| `custom_system_prompt`      | text?   | Appended to agent system prompt  |
| `default_thread_visibility` | text    | "private" / "link" / "repo"      |
| `agent_model_preferences`   | jsonb?  | Enable/disable agents and models |

### `environment`

Per-user, per-repo configuration for sandbox setup.

| Column                  | Type         | Notes                                     |
| ----------------------- | ------------ | ----------------------------------------- |
| `user_id`               | text FK→user |                                           |
| `is_global`             | boolean      | Global vs repo-specific                   |
| `repo_full_name`        | text         |                                           |
| `environment_variables` | jsonb        | `[{key, valueEncrypted}]` — **encrypted** |
| `mcp_config_encrypted`  | text?        | MCP server config — **encrypted**         |
| `setup_script`          | text?        | Custom setup script                       |

**Unique:** (user_id, repo_full_name)

### `agent_provider_credentials`

Unified credential storage for all AI agent providers. Replaces deprecated per-provider tables.

| Column                    | Type         | Notes                                                  |
| ------------------------- | ------------ | ------------------------------------------------------ |
| `user_id`                 | text FK→user |                                                        |
| `agent`                   | text         | "claudeCode" / "gemini" / "amp" / "codex" / "opencode" |
| `type`                    | text         | "api-key" / "oauth"                                    |
| `is_active`               | boolean      |                                                        |
| `api_key_encrypted`       | text?        | **Encrypted**                                          |
| `access_token_encrypted`  | text?        | **Encrypted**                                          |
| `refresh_token_encrypted` | text?        | **Encrypted**                                          |
| `metadata`                | jsonb?       | Provider-specific metadata                             |

### `subscription`

Stripe subscription tracking.

| Column                        | Type      | Notes                                    |
| ----------------------------- | --------- | ---------------------------------------- |
| `plan`                        | text      | Plan name                                |
| `reference_id`                | text      | User ID                                  |
| `stripe_subscription_id`      | text?     |                                          |
| `status`                      | text      | "active" / "canceled" / "trialing" / etc |
| `period_start` / `period_end` | timestamp |                                          |
| `cancel_at_period_end`        | boolean   |                                          |

### `automations`

User-defined automation rules (cron, PR triggers).

| Column           | Type       | Notes                       |
| ---------------- | ---------- | --------------------------- |
| `trigger_type`   | text       | e.g. "pull_request", "cron" |
| `trigger_config` | jsonb      | Trigger-specific config     |
| `repo_full_name` | text       | Target repo                 |
| `action`         | jsonb      | What to do when triggered   |
| `next_run_at`    | timestamp? | For cron scheduling         |

### `usage_events`

Token usage tracking for billing.

| Column                                                   | Type     | Notes                                              |
| -------------------------------------------------------- | -------- | -------------------------------------------------- |
| `event_type`                                             | text     | "claude_cost_usd" / "billable_anthropic_usd" / etc |
| `value`                                                  | numeric  | Cost or duration                                   |
| `sku`                                                    | text?    | Specific model SKU                                 |
| `input_tokens` / `cached_input_tokens` / `output_tokens` | integer? |                                                    |

### `usage_events_agg_cache_sku`

Materialized running totals for fast usage queries. Watermarked for incremental updates.

### `user_credits` / `user_credit_balance`

Credit system: signup bonuses, Stripe top-ups, admin adjustments.

### Slack Tables

- `slack_installation` — Workspace-level bot installation
- `slack_account` — User ↔ Slack account link
- `slack_settings` — Per-user per-workspace defaults

### Feature Flags

- `feature_flags` — Global flag definitions
- `user_feature_flags` — Per-user overrides

### Other Tables

- `apikey` — Better Auth API key management with rate limiting
- `verification` — Better Auth verification tokens
- `waitlist` / `onboarding_questionnaire` / `allowed_signup` — Onboarding flow
- `access_codes` / `reengagement_emails` / `onboarding_completion_emails` — Growth
- `feedback` — In-app feedback
- `claude_session_checkpoints` — R2 references for session state
- `user_info_server_side` — Server-only user data (auto-reload state)
- `user_stripe_promotion_code` — Coupon/promo management

## Deprecated Tables (DO NOT USE)

- `claude_oauth_tokens` → replaced by `agent_provider_credentials`
- `gemini_auth` → replaced by `agent_provider_credentials`
- `amp_auth` → replaced by `agent_provider_credentials`
- `openai_auth` → replaced by `agent_provider_credentials`

## Schema Design Patterns

1. **UUIDs everywhere** via `gen_random_uuid()` — no auto-increment IDs
2. **Soft references** with `onDelete: "set null"` for cross-entity links (PRs, automations)
3. **Cascading deletes** for owned entities (sessions, settings, threads under user)
4. **Encrypted at rest** for all sensitive data (tokens, env vars, API keys)
5. **JSONB for flexible data** — messages, env vars, metadata, preferences
6. **Aggressive indexing** — compound indexes on (user_id, status), (user_id, created_at), etc.
7. **Version field on threads** — enables schema evolution of the thread model
