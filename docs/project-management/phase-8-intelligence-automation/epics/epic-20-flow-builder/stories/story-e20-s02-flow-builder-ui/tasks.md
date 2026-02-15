# E20-S02: Tasks

## T1: Install ReactFlow library

- [x] Install `reactflow` package and TypeScript types
- [x] Verify compatibility with React 19 and Next.js 16
- [x] Create a basic ReactFlow canvas component as proof of concept
- [x] Configure ReactFlow with dark theme background and grid

## T2: Create flow editor page with node-based canvas

- [x] Create flow editor page route at `/workspaces/:workspaceId/flows/:flowId/editor`
- [x] Render ReactFlow canvas with zoom, pan, and minimap controls
- [x] Add a toolbar with node type palette (drag to add nodes)
- [x] Add save/discard buttons in the toolbar
- [x] Add flow name and description fields in the header
- [x] Style the editor with Fennec dark theme

## T3: Implement trigger nodes (cron, webhook, manual)

- [x] Create `trigger-node.tsx` custom ReactFlow node component
- [x] Cron trigger: show cron expression input and human-readable schedule preview
- [x] Webhook trigger: show webhook URL (auto-generated) and event filter
- [x] Manual trigger: show "Run Manually" button configuration
- [x] Each trigger node has one output handle (connects to action or condition)
- [x] Style trigger nodes with a distinct color (e.g., blue border)

## T4: Implement action nodes (create thread, run task, send notification)

- [x] Create `action-node.tsx` custom ReactFlow node component
- [x] Create thread action: configure project, repository, message template, and model
- [x] Run task action: configure task template or inline task description
- [x] Send notification action: configure channel (email/in-app) and message template
- [x] Each action node has one input handle and one output handle
- [x] Style action nodes with a distinct color (e.g., orange border)

## T5: Implement condition nodes (if/else based on task output, status, cost)

- [x] Create `condition-node.tsx` custom ReactFlow node component
- [x] Condition types: task status check, output contains, cost threshold
- [x] Each condition node has one input handle and two output handles (true/false)
- [x] Show condition expression in the node body
- [x] Support editing the condition expression inline
- [x] Style condition nodes with a distinct color (e.g., yellow border)

## T6: Implement flow save/load with JSONB storage

- [x] Serialize ReactFlow state (nodes, edges, viewport) to JSON
- [x] Save flow definition to `flow.definition` JSONB column via API
- [x] Load flow definition from API and restore ReactFlow state
- [x] Handle migration of flow definitions (version field for future schema changes)
- [x] Add auto-save with debounce (save after 2 seconds of inactivity)
- [x] Show save status indicator (saved/unsaved changes)
