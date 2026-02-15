# E20-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can visually build multi-step automation flows

- [x] Trigger, action, and condition nodes can be dragged onto the canvas
- [x] Nodes can be connected by dragging between handles
- [x] Connections are visually rendered as edges between nodes
- [x] Nodes can be repositioned by dragging on the canvas
- [x] Nodes can be deleted from the canvas

### AC2: Node types are correctly implemented

- [x] Trigger nodes support cron, webhook, and manual types with correct configuration
- [x] Action nodes support create thread, run task, and send notification with correct configuration
- [x] Condition nodes support if/else with multiple condition types
- [x] Each node type has a distinct visual style

### AC3: Flows save and load correctly

- [x] Saving a flow persists nodes, edges, and viewport to the database
- [x] Loading a flow restores the exact canvas state (positions, connections, configs)
- [x] Auto-save works after a period of inactivity
- [x] Save status indicator shows whether changes are saved or unsaved

### AC4: Flow editor is usable

- [x] Canvas supports zoom, pan, and minimap navigation
- [x] Toolbar provides easy access to node creation
- [x] Dark theme styling is consistent with the rest of the application
- [x] Editor is responsive and performs well with 20+ nodes
