# E20-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can visually build multi-step automation flows

- [ ] Trigger, action, and condition nodes can be dragged onto the canvas
- [ ] Nodes can be connected by dragging between handles
- [ ] Connections are visually rendered as edges between nodes
- [ ] Nodes can be repositioned by dragging on the canvas
- [ ] Nodes can be deleted from the canvas

### AC2: Node types are correctly implemented

- [ ] Trigger nodes support cron, webhook, and manual types with correct configuration
- [ ] Action nodes support create thread, run task, and send notification with correct configuration
- [ ] Condition nodes support if/else with multiple condition types
- [ ] Each node type has a distinct visual style

### AC3: Flows save and load correctly

- [ ] Saving a flow persists nodes, edges, and viewport to the database
- [ ] Loading a flow restores the exact canvas state (positions, connections, configs)
- [ ] Auto-save works after a period of inactivity
- [ ] Save status indicator shows whether changes are saved or unsaved

### AC4: Flow editor is usable

- [ ] Canvas supports zoom, pan, and minimap navigation
- [ ] Toolbar provides easy access to node creation
- [ ] Dark theme styling is consistent with the rest of the application
- [ ] Editor is responsive and performs well with 20+ nodes
