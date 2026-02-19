# E46 State Audit — Frontend State Inventory

> Produced by E46-S01 (State Audit). This document catalogs all duplicated server state, context provider overlap, and streaming state duplication in `apps/web/src/`.

---

## 1. useState/useReducer Inventory

### 1.1 Pure UI State (KEEP-LOCAL)

These are legitimate local UI concerns — toggles, form drafts, animation flags. No migration needed.

| File                                               | State Variable(s)                                                                                | Purpose                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------- |
| `components/agent-harness-selector.tsx`            | `open`                                                                                           | Dropdown open/close         |
| `components/automations/automation-list.tsx`       | `isCreateOpen`, `formName`, `formDescription`, `formCronSchedule`, `formActionMessage`           | Create dialog + form fields |
| `components/mobile-nav.tsx`                        | `fabOpen`                                                                                        | FAB menu toggle             |
| `components/project-picker.tsx`                    | `createOpen`                                                                                     | Create dialog toggle        |
| `components/flows/step-result.tsx`                 | `expanded`                                                                                       | Expand/collapse             |
| `components/onboarding/getting-started.tsx`        | `dismissed`                                                                                      | Dismissal flag              |
| `components/skills/skill-list.tsx`                 | `editorOpen`, `deleteDialogOpen`, `showTemplates`                                                | Dialog toggles              |
| `components/flows/flow-run-monitor.tsx`            | `expanded`                                                                                       | Expand/collapse             |
| `components/model-selector.tsx`                    | `open`                                                                                           | Dropdown toggle             |
| `components/notifications/notification-bell.tsx`   | `open`                                                                                           | Popover toggle              |
| `components/terminal/terminal-toggle.tsx`          | `isOpen`                                                                                         | Terminal panel toggle       |
| `components/brain/task-proposal-card.tsx`          | `expanded`                                                                                       | Expand/collapse             |
| `components/flows/approval-card.tsx`               | `expanded`                                                                                       | Expand/collapse             |
| `components/skills/skill-editor.tsx`               | `name`, `slug`, `content`, `autoSlug`                                                            | Form draft state            |
| `components/knowledge/knowledge-list.tsx`          | `editorOpen`, `deleteDialogOpen`                                                                 | Dialog toggles              |
| `components/integrations/slack-config.tsx`         | `name`, `webhookUrl`, `defaultChannel`                                                           | Form draft state            |
| `components/thread/split-panel-layout.tsx`         | `rightRatio`, `collapsed`, `isDragging`                                                          | Panel resize UI             |
| `components/terminal/live-terminal.tsx`            | `isPaused`, `selectedAgent`, `messageInput`, `userScrolled`                                      | Terminal UI state           |
| `components/onboarding/onboarding-wizard.tsx`      | `currentStepIndex`                                                                               | Wizard step                 |
| `components/flow-editor/flow-editor.tsx`           | `flowName`, `flowDescription`, `hasUnsavedChanges`                                               | Form draft                  |
| `components/flows/flow-config-form.tsx`            | `name`, `description`, `approvalGateEnabled`, `repo`, `branches`, `cron`, `customInstructions`   | Form draft                  |
| `components/visual-preview.tsx`                    | `selectedIdx`, `compareIdx`, `dropdownOpen`, `compareDropdownOpen`                               | Preview selection UI        |
| `components/knowledge/knowledge-editor.tsx`        | `title`, `content`                                                                               | Form draft                  |
| `components/chat/sprint-action-card.tsx`           | `name`, `goal`, `creating`, `created`, `dismissed`, `editing`                                    | Card interaction state      |
| `components/project/create-project-dialog.tsx`     | `name`, `repoUrl`, `language`, `description`, `submitting`, `manualMode`                         | Form draft + submission     |
| `components/integrations/integration-list.tsx`     | `showSlackConfig`                                                                                | Dialog toggle               |
| `components/terminal/terminal-panel.tsx`           | `expanded`                                                                                       | Expand/collapse             |
| `components/thread/task-proposal-card.tsx`         | `expanded`                                                                                       | Expand/collapse             |
| `components/personas/persona-editor.tsx`           | `name`, `avatar`, `role`, `instructions`                                                         | Form draft                  |
| `components/flows/webhook-mapping.tsx`             | `isDialogOpen`                                                                                   | Dialog toggle               |
| `components/chat/model-selector.tsx`               | `open`, `saving`                                                                                 | Dropdown + submission       |
| `components/chat/chat-message.tsx`                 | `copied`                                                                                         | Copy feedback               |
| `components/personas/persona-list.tsx`             | `editorOpen`, `deleteDialogOpen`, `showTemplates`                                                | Dialog toggles              |
| `components/thread/tool-call-message.tsx`          | `expanded`                                                                                       | Expand/collapse             |
| `components/pull-command-card.tsx`                 | `expanded`, `copied`                                                                             | Expand + copy feedback      |
| `components/settings/credential-settings.tsx`      | `isCreateOpen`, `formProvider`, `formValue`                                                      | Form draft                  |
| `components/chat/task-action-card.tsx`             | `title`, `description`, `editing`, `creating`, `created`, `dismissed`                            | Card interaction            |
| `components/sidebar/project-selector.tsx`          | `createOpen`                                                                                     | Dialog toggle               |
| `components/chat/message-input.tsx`                | `charCount`, `isFocused`, `showSlashMenu`, `slashFilter`, `selectedIndex`, `isDragging`          | Input UI state              |
| `components/chat/prd-card.tsx`                     | `expanded`, `dismissed`, `approved`                                                              | Card interaction            |
| `components/thread/inline-image.tsx`               | `error`, `lightbox`                                                                              | Image display state         |
| `components/tasks/task-column.tsx`                 | `collapsed`                                                                                      | Column toggle               |
| `components/settings/environment-settings.tsx`     | `isCreateOpen`, `formKey`, `formValue`, `formDescription`                                        | Form draft                  |
| `components/thread/message-list.tsx`               | `autoScroll`                                                                                     | Scroll behavior             |
| `components/thread/thread-actions.tsx`             | `confirmingStop`                                                                                 | Confirmation UI             |
| `components/thread/terminal-side-panel.tsx`        | `initialized`                                                                                    | One-time init flag          |
| `components/thread/chat-panel.tsx`                 | `value`                                                                                          | Input value                 |
| `components/chat/sprint-plan-card.tsx`             | `expanded`, `creating`, `created`                                                                | Card interaction            |
| `components/settings/account-tab.tsx`              | `name`, `currentPassword`, `newPassword`, `confirmPassword`, `deleteConfirm`, `deleteDialogOpen` | Form state                  |
| `components/tasks/task-detail-sheet.tsx`           | `resuming`, `editingTitle`, `titleDraft`                                                         | Sheet interaction           |
| `components/chat/message-list.tsx`                 | `showScrollButton`                                                                               | Scroll UI                   |
| `components/thread/copy-button.tsx`                | `copied`                                                                                         | Copy feedback               |
| `components/sidebar/mobile-sidebar.tsx`            | `open`                                                                                           | Sidebar toggle              |
| `components/thread/thread-header.tsx`              | `editing`, `value`                                                                               | Inline edit                 |
| `components/sidebar/workspace-selector.tsx`        | `createOpen`, `renameOpen`, `deleteOpen`                                                         | Dialog toggles              |
| `components/chat/streaming-message.tsx`            | `expanded` (x2)                                                                                  | Expand/collapse             |
| `components/chat/requirement-summary-card.tsx`     | `checked`                                                                                        | Checkbox UI                 |
| `components/chat/task-proposal-card.tsx`           | `expanded`, `allApproved`, `allRejected`, `approving`, `sprintOpen`, `createdCount`              | Card interaction            |
| `components/settings/setup-script-settings.tsx`    | `content`, `isDirty`                                                                             | Form draft                  |
| `components/sprints/create-sprint-dialog.tsx`      | `name`, `goal`, `startDate`, `endDate`, `submitting`                                             | Form draft                  |
| `components/cost/budget-settings.tsx`              | `hardStop`, `autoDowngrade`                                                                      | Toggle settings             |
| `components/workspace/create-workspace-dialog.tsx` | `name`, `description`, `submitting`                                                              | Form draft                  |
| `components/settings/mcp-server-settings.tsx`      | `isCreateOpen`, `formName`, `formCommand`, `formArgs`, `formTransport`                           | Form draft                  |
| `components/workspace/delete-workspace-dialog.tsx` | `submitting`                                                                                     | Submission flag             |
| `components/activity/activity-event.tsx`           | `expanded`, `detailsHeight`                                                                      | Expand + animation          |
| `components/activity/activity-feed.tsx`            | `userScrolled`, `newEventCount`, `isAtBottom`                                                    | Scroll behavior             |
| `components/workspace/link-project-dialog.tsx`     | `loading`, `search`, `submitting`                                                                | Form + submission           |
| `components/projects/project-card.tsx`             | `confirming`, `unlinking`, `saving`                                                              | Card interaction            |
| `components/workspace/rename-workspace-dialog.tsx` | `name`                                                                                           | Form draft                  |
| `hooks/use-command-bar.ts`                         | `open`                                                                                           | Command bar toggle          |

### 1.2 Duplicated Server State (MIGRATE-TO-QUERY or ELIMINATE)

**No instances found.** All `useState` calls in components hold purely local UI state (form drafts, toggles, expand/collapse, copy feedback, submission flags). No component-level `useState` directly duplicates data already available from TanStack Query hooks in `apps/web/src/api/`.

The duplication occurs at the **context provider level** (see Section 2) and **streaming hook level** (see Section 3), not in individual components.

---

## 2. Context Provider Analysis

### 2.1 workspace-context.tsx — MIGRATE

**State held:**

- `currentWorkspace` (useState) — duplicates data from `useGetWorkspaces()` React Query hook
- `workspaces` — passed through from `useGetWorkspaces()` (thin wrapper, no duplication)
- localStorage persistence via `fennec-workspace-id`

**Classification:** MIGRATE-TO-SESSION-STORE

- `currentWorkspace` selection is client-side navigation state, not server state
- The workspace list itself comes from React Query (good)
- But `currentWorkspace` is a local copy of one item from the query cache, creating a stale reference risk
- localStorage persistence should move to server-synced user preferences

**Cross-provider dependency:** None inbound. ProjectContext depends on WorkspaceContext (`currentWorkspace?.id`).

### 2.2 project-context.tsx — MIGRATE

**State held:**

- `currentProject` (useState) — duplicates data from `useGetProjects(workspaceId)` React Query hook
- `projects` — passed through from `useGetProjects()` (thin wrapper)
- localStorage persistence via `fennec-project-id-{workspaceId}`

**Classification:** MIGRATE-TO-SESSION-STORE

- Same pattern as workspace: `currentProject` is a local copy of a query cache item
- Depends on `useWorkspace()` for `workspaceId` — cross-provider dependency
- localStorage persistence should move to server-synced preferences

**Cross-provider dependency:** Reads from WorkspaceContext.

### 2.3 sidebar-context.tsx — MIGRATE

**State held:**

- `collapsed` (useState) — purely client UI state
- localStorage persistence via `fennec-sidebar-collapsed`

**Classification:** MIGRATE-TO-SESSION-STORE

- Pure UI state, no server data duplication
- Good candidate for Zustand session store
- localStorage can be replaced by store persistence middleware

**Cross-provider dependency:** None.

### 2.4 notification-context.tsx — KEEP

**State held:**

- `notifications` (useState) — ephemeral client-side notification list
- `unreadCount` — derived from notifications array

**Classification:** KEEP-LOCAL

- Purely client-side ephemeral state (notifications are not persisted server-side)
- Subscribes to WebSocket via `subscribeUser("notification", ...)` — appropriate pattern
- No server data duplication

**Cross-provider dependency:** Reads from WebSocketContext (`subscribeUser`).

### 2.5 websocket-context.tsx — KEEP

**State held:**

- `userConnectionStatus` (useState) — connection status tracking
- Connection factories (no state duplication)

**Classification:** KEEP

- Infrastructure provider, not data state
- Manages WebSocket connection lifecycle
- Correctly invalidates React Query cache on events (`thread_update`, `task_update`, `sprint_update`, `query_invalidation`)
- No data duplication — the cache invalidation pattern is correct

**Cross-provider dependency:** None inbound. NotificationContext depends on it.

### 2.6 query-provider.tsx — KEEP

**State held:** None (stateless wrapper around `QueryClientProvider`)

**Classification:** KEEP

- Pure infrastructure, no issues

**Cross-provider dependency:** None.

### Context Provider Summary

| Provider             | Classification | Reason                                                                                 |
| -------------------- | -------------- | -------------------------------------------------------------------------------------- |
| workspace-context    | MIGRATE        | `currentWorkspace` is stale copy of query cache item; localStorage                     |
| project-context      | MIGRATE        | `currentProject` is stale copy of query cache item; localStorage; depends on workspace |
| sidebar-context      | MIGRATE        | Pure UI state better suited for Zustand; localStorage                                  |
| notification-context | KEEP           | Ephemeral client state, no duplication                                                 |
| websocket-context    | KEEP           | Infrastructure, correct cache invalidation pattern                                     |
| query-provider       | KEEP           | Stateless infrastructure wrapper                                                       |

**Target:** 6 providers -> 3 providers (query, websocket, notification)

---

## 3. Streaming Hook Analysis

### 3.1 use-thread-stream.ts — MIGRATE

**State held:**

- `streamingMessages` (useState<StreamingMessage[]>) — accumulates `agent_output` events
- `threadStatus` (useState<ThreadStatus>) — tracks agent lifecycle phase
- `connectionStatus` (useState<ConnectionStatus>) — WebSocket connection status

**Duplication:**

- `streamingMessages` holds data that should live in React Query cache under `["messages", threadId]`. Currently cleared on `turn_complete` and replaced by a full query refetch. This creates a gap where streaming data and query data exist in parallel.
- `threadStatus` duplicates what could be stored in `["thread", threadId]` query data (the thread's status field).

**Recommendation:** MIGRATE

- `agent_output` events should write directly to React Query cache via `queryClient.setQueryData(["messages", threadId], ...)`
- `threadStatus` should update `["thread", threadId]` cache entry
- `connectionStatus` can remain as local state (it's connection infrastructure, not server data)
- On `turn_complete`, invalidate the query to get authoritative server data

### 3.2 use-live-task-stream.ts — KEEP (with caveat)

**State held:**

- `entries` (useState<LiveTaskEntry[]>) — rolling window of recent task update events (max 20)

**Duplication:**

- Partial overlap with `["tasks"]` query data. The hook transforms `task_update` WebSocket events into `LiveTaskEntry` objects for a dashboard feed display.
- However, this is a **derived view** (rolling activity feed) rather than a duplicate of the canonical task list. The data shape is different (LiveTaskEntry vs Task).

**Recommendation:** KEEP as ephemeral stream state

- The rolling feed is a UI concern, not a server-state mirror
- No action needed unless the dashboard is refactored to use React Query task data directly
- Low priority for migration

### 3.3 use-realtime-events.ts — KEEP (with caveat)

**State held:**

- `events` (useState<RealtimeEvent[]>) — capped event history (max 50)

**Duplication:**

- Transforms `UserEvent` (task_update, notification) into `RealtimeEvent` for activity feed display
- Similar to use-live-task-stream: this is a **derived activity log**, not a duplicate of canonical server data

**Recommendation:** KEEP as ephemeral stream state

- Activity log pattern is appropriate for local state
- Could potentially be replaced by a server-side activity API + React Query, but that's a separate feature
- Low priority for migration

### Streaming Hook Summary

| Hook                 | Classification | Priority | Reason                                                                  |
| -------------------- | -------------- | -------- | ----------------------------------------------------------------------- |
| use-thread-stream    | MIGRATE        | HIGH     | `streamingMessages` and `threadStatus` duplicate React Query cache data |
| use-live-task-stream | KEEP           | LOW      | Derived activity feed, different data shape from canonical tasks        |
| use-realtime-events  | KEEP           | LOW      | Derived event log, not a server-state mirror                            |

---

## 4. Priority-Ranked Migration Plan

### Priority 1: HIGH — Streaming State Duplication (E46-S03)

**Target:** `use-thread-stream.ts`

- Eliminate `streamingMessages` useState — write `agent_output` events directly to `["messages", threadId]` via `queryClient.setQueryData`
- Eliminate `threadStatus` useState — update `["thread", threadId]` cache entry on `status_change` events
- Keep `connectionStatus` as local state
- **Impact:** Removes the primary source of state inconsistency (streaming vs. cached messages)

### Priority 2: HIGH — Context Provider Consolidation (E46-S04)

**Target:** `workspace-context.tsx`, `project-context.tsx`, `sidebar-context.tsx`

- Replace all three with a single Zustand session store holding `currentWorkspaceId`, `currentProjectId`, `sidebarCollapsed`
- Components read workspace/project objects from React Query cache using the ID from the store
- Eliminates stale-reference bugs where `currentWorkspace` object in context diverges from query cache
- **Impact:** Removes 3 context providers, eliminates cross-provider dependency chain

### Priority 3: MEDIUM — localStorage Removal (E46-S05)

**Target:** All `localStorage.getItem`/`setItem` calls in contexts

- Replace with Zustand persist middleware (short term) or server-synced user preferences API (long term)
- Affected keys: `fennec-workspace-id`, `fennec-project-id-{workspaceId}`, `fennec-sidebar-collapsed`
- **Impact:** Consistent state across tabs/sessions

### Priority 4: LOW — Activity Stream Hooks

**Target:** `use-live-task-stream.ts`, `use-realtime-events.ts`

- No immediate action needed
- Consider migration if/when a server-side activity API is introduced
- Current pattern (ephemeral rolling window) is acceptable

---

## 5. Summary Statistics

| Category                                | Count          | Action                              |
| --------------------------------------- | -------------- | ----------------------------------- |
| Component useState (pure UI)            | ~120 instances | KEEP                                |
| Component useState (server duplication) | 0 instances    | N/A                                 |
| Context providers (migrate)             | 3              | MIGRATE to Zustand                  |
| Context providers (keep)                | 3              | KEEP                                |
| Streaming hooks (migrate)               | 1              | MIGRATE to React Query cache writes |
| Streaming hooks (keep)                  | 2              | KEEP                                |
| localStorage keys to remove             | 3              | MIGRATE to store/server             |
