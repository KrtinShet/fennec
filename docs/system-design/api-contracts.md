# API Contracts

> Key API endpoints and contracts.
> Primary sources: `packages/cli-api-contract/src/index.ts`, `apps/www/src/app/api/`, `apps/www/src/server-actions/`

## CLI API (ORPC Contract)

File: `packages/cli-api-contract/src/index.ts`
Route: `apps/www/src/app/api/cli/[[...slug]]/route.ts`
Router: `apps/www/src/server/orpc/cli-router.ts`

### `threads.list`

```typescript
Input:  { repo?: string }
Output: Array<{
  id: string;
  name: string | null;
  branchName: string | null;
  githubRepoFullName: string | null;
  githubPRNumber: number | null;
  status: string;
  updatedAt: Date;
  isUnread: boolean;
  hasChanges?: boolean;
}>
```

### `threads.detail`

```typescript
Input:  { threadId: string }
Output: {
  threadId: string;
  sessionId: string | null;
  name: string | null;
  branchName: string | null;
  baseBranchName: string | null;
  githubRepoFullName: string | null;
  githubPRNumber: number | null;
  jsonl: any[] | null;  // Full message history
  agent: AIAgent;
  hasChanges?: boolean;
}
```

### `threads.create`

```typescript
Input:  {
  message: string;
  githubRepoFullName: string;
  repoBaseBranchName?: string;
  createNewBranch?: boolean;
  mode?: "plan" | "execute";
  model?: AIModelExternal;
}
Output: {
  threadId: string;
  branchName: string | null;
}
```

### `auth.whoami`

```typescript
Input:  void
Output: { userId: string }
```

### Error Types

```typescript
errors: {
  UNAUTHORIZED: "Unauthorized",
  NOT_FOUND: "Not found",
  INTERNAL_ERROR: "Internal server error",
  RATE_LIMIT_EXCEEDED: "Rate limit exceeded",
}
```

## Daemon Event API

Route: `POST /api/daemon-event`
Auth: `X-Daemon-Token` header

```typescript
// Request body
type DaemonEventAPIBody = {
  threadId: string;
  threadChatId: string;
  messages: ClaudeMessage[];
  timezone: string;
};
```

This is the primary data ingestion endpoint. The daemon inside each sandbox POSTs batched agent output here.

## Internal APIs

### Broadcast Auth

Route: `GET /api/internal/broadcast?channel={channel}`
Auth: `X-Daemon-Token` or `Authorization: Bearer <token>`
Purpose: Validates whether a client can connect to a broadcast channel

### Daemon Token

Route: `/api/internal/daemon-token`
Purpose: Issue/validate daemon authentication tokens

### Sandbox Keepalive

Route: `POST /api/internal/broadcast/sandbox/keepalive`
Auth: `Authorization: Bearer <token>`

```typescript
Body: {
  sandboxId: string;
  threadId: string;
}
```

### Sandbox Environment

Route: `POST /api/internal/broadcast/sandbox/env`
Auth: `Authorization: Bearer <token>`

```typescript
Body: {
  sandboxId: string;
  threadId: string;
}
Response: {
  environmentVariables: Record<string, string>;
}
```

## Proxy APIs

These proxy agent API calls through the server for billing/metering:

| Route                   | Target         | Purpose                    |
| ----------------------- | -------------- | -------------------------- |
| `/api/proxy/anthropic`  | Anthropic API  | Claude usage metering      |
| `/api/proxy/google`     | Google AI API  | Gemini usage metering      |
| `/api/proxy/openai`     | OpenAI API     | Codex usage metering       |
| `/api/proxy/openrouter` | OpenRouter API | Multi-model usage metering |

Each proxy:

1. Authenticates the request (daemon token)
2. Forwards to the provider API
3. Logs usage events to `usage_events` table
4. Returns the response

## Webhook APIs

### GitHub Webhooks

Route: `POST /api/webhooks/github`
Handles:

- `@terragon` mentions in issues/PRs/comments → creates threads
- PR events (opened, closed, merged) → updates `github_pr` table, triggers automations
- Check run events → updates `github_check_run` table

### Slack Webhooks

Route: `POST /api/webhooks/slack`
Handles:

- `@terragon` mentions → creates threads
- Slash commands

### Stripe Webhooks

Handled by Better Auth's Stripe plugin:

- Subscription events
- Credit top-up events
- Checkout session events (promo codes)

## Server Actions (Next.js)

Server actions are the primary API surface for the web app. Located in `apps/www/src/server-actions/`.

### Thread Operations

| Action             | File                    | Purpose                   |
| ------------------ | ----------------------- | ------------------------- |
| `newThread`        | `new-thread.ts`         | Create new thread         |
| `followUp`         | `follow-up.ts`          | Send follow-up message    |
| `stopThread`       | `stop-thread.ts`        | Stop running agent        |
| `deleteThread`     | `delete-thread.ts`      | Delete thread             |
| `archiveThread`    | `archive-thread.ts`     | Archive thread            |
| `retryThread`      | `retry-thread.ts`       | Retry failed thread       |
| `redoThread`       | `redo-thread.ts`        | Redo thread from scratch  |
| `forkThread`       | `fork-thread.ts`        | Fork into new thread      |
| `getThread`        | `get-thread.ts`         | Get thread details        |
| `getThreads`       | `get-threads.ts`        | List user's threads       |
| `readThread`       | `read-thread.ts`        | Mark as read              |
| `updateThreadName` | `update-thread-name.ts` | Rename thread             |
| `draftThread`      | `draft-thread.ts`       | Save/update draft         |
| `scheduledThread`  | `scheduled-thread.ts`   | Schedule thread execution |
| `approvePlan`      | `approve-plan.ts`       | Approve agent's plan      |

### Settings & Config

| Action                   | Purpose                        |
| ------------------------ | ------------------------------ |
| `userSettings`           | Update user preferences        |
| `userFlags`              | Update feature flags           |
| `userRepos`              | List accessible GitHub repos   |
| `createEnvironment`      | Create repo environment config |
| `deleteEnvironment`      | Delete environment             |
| `environmentVariables`   | Manage env vars                |
| `environmentSetupScript` | Manage setup script            |
| `mcpConfig`              | Manage MCP server config       |
| `threadVisibility`       | Set thread visibility          |

### Credentials

| Action            | Purpose                           |
| ----------------- | --------------------------------- |
| `credentials`     | Manage agent provider credentials |
| `userCredentials` | Get credential status             |
| `claudeOauth`     | Claude OAuth flow                 |
| `codexAuth`       | Codex/OpenAI OAuth flow           |
| `cliApiToken`     | CLI API token management          |

### Billing

| Action              | Purpose             |
| ------------------- | ------------------- |
| `billing`           | Billing info        |
| `subscription`      | Manage subscription |
| `credits`           | Credit operations   |
| `creditBreakdown`   | Usage breakdown     |
| `userCreditBalance` | Current balance     |

### GitHub Integration

| Action              | Purpose                |
| ------------------- | ---------------------- |
| `pullRequest`       | PR operations          |
| `markPrReady`       | Mark draft PR as ready |
| `fixGithubChecks`   | Re-run check runs      |
| `githubFileContent` | Read file from GitHub  |
| `githubTreeSearch`  | Search repo file tree  |

### Other

| Action                  | Purpose              |
| ----------------------- | -------------------- |
| `automations`           | CRUD automations     |
| `feedback`              | Submit feedback      |
| `onboarding`            | Onboarding flow      |
| `slack`                 | Slack integration    |
| `stats`                 | Usage statistics     |
| `transcribeAudio`       | Audio transcription  |
| `generateFileUploadUrl` | R2 pre-signed URLs   |
| `retryGitCheckpoint`    | Retry failed git ops |

## Daemon Message Protocol

### Unix Socket Messages (Server → Daemon)

```typescript
// Start agent
{ type: "claude"; token: string; prompt: string; model: string;
  agent: AIAgent; agentVersion: number; sessionId: string | null;
  threadId: string; threadChatId: string;
  featureFlags?: FeatureFlags; permissionMode?: "allowAll" | "plan";
  useCredits?: boolean }

// Stop specific process
{ type: "stop"; threadId: string; threadChatId: string; token: string }

// Kill all processes and exit
{ type: "kill" }

// Health check
{ type: "ping" }
```

### Agent Output Messages (Daemon → Server)

```typescript
// System init
{ type: "system"; subtype: "init"; session_id: string; tools: string[] }

// Agent message
{ type: "assistant"; message: MessageParam; parent_tool_use_id: string | null; session_id: string }

// User message (tool results)
{ type: "user"; message: MessageParam; parent_tool_use_id: string | null; session_id: string }

// Success result
{ type: "result"; subtype: "success"; total_cost_usd: number; duration_ms: number;
  is_error: boolean; num_turns: number; result: string; session_id: string }

// Max turns error
{ type: "result"; subtype: "error_max_turns"; ... }

// Execution error
{ type: "result"; subtype: "error_during_execution"; error: string; ... }

// Custom stop (user stopped)
{ type: "custom-stop"; session_id: null; duration_ms: number }

// Custom error (process crashed)
{ type: "custom-error"; session_id: null; duration_ms: number; error_info?: string }
```

## Fennec-v2 Notes

- The ORPC CLI contract is clean — lift it and extend
- Server actions are the right pattern for Next.js App Router
- The daemon event API is the critical integration point — keep it simple
- Proxy APIs are only needed if doing server-side billing/metering
- Consider GraphQL or tRPC as alternatives to ORPC if more familiar
