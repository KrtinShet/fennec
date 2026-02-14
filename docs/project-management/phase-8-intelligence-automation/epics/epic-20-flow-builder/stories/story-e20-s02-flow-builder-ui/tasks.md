# E20-S02: Tasks

## T1: Install ReactFlow library

- [ ] Install `reactflow` package and TypeScript types
- [ ] Verify compatibility with React 19 and Next.js 16
- [ ] Create a basic ReactFlow canvas component as proof of concept
- [ ] Configure ReactFlow with dark theme background and grid

## T2: Create flow editor page with node-based canvas

- [ ] Create flow editor page route at `/workspaces/:workspaceId/flows/:flowId/editor`
- [ ] Render ReactFlow canvas with zoom, pan, and minimap controls
- [ ] Add a toolbar with node type palette (drag to add nodes)
- [ ] Add save/discard buttons in the toolbar
- [ ] Add flow name and description fields in the header
- [ ] Style the editor with Fennec dark theme

## T3: Implement trigger nodes (cron, webhook, manual)

- [ ] Create `trigger-node.tsx` custom ReactFlow node component
- [ ] Cron trigger: show cron expression input and human-readable schedule preview
- [ ] Webhook trigger: show webhook URL (auto-generated) and event filter
- [ ] Manual trigger: show "Run Manually" button configuration
- [ ] Each trigger node has one output handle (connects to action or condition)
- [ ] Style trigger nodes with a distinct color (e.g., blue border)

## T4: Implement action nodes (create thread, run task, send notification)

- [ ] Create `action-node.tsx` custom ReactFlow node component
- [ ] Create thread action: configure project, repository, message template, and model
- [ ] Run task action: configure task template or inline task description
- [ ] Send notification action: configure channel (email/in-app) and message template
- [ ] Each action node has one input handle and one output handle
- [ ] Style action nodes with a distinct color (e.g., orange border)

## T5: Implement condition nodes (if/else based on task output, status, cost)

- [ ] Create `condition-node.tsx` custom ReactFlow node component
- [ ] Condition types: task status check, output contains, cost threshold
- [ ] Each condition node has one input handle and two output handles (true/false)
- [ ] Show condition expression in the node body
- [ ] Support editing the condition expression inline
- [ ] Style condition nodes with a distinct color (e.g., yellow border)

## T6: Implement flow save/load with JSONB storage

- [ ] Serialize ReactFlow state (nodes, edges, viewport) to JSON
- [ ] Save flow definition to `flow.definition` JSONB column via API
- [ ] Load flow definition from API and restore ReactFlow state
- [ ] Handle migration of flow definitions (version field for future schema changes)
- [ ] Add auto-save with debounce (save after 2 seconds of inactivity)
- [ ] Show save status indicator (saved/unsaved changes)
