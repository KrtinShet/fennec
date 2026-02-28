# E04-S03 Task Breakdown

## T1. Control Buttons

- [x] Add to mission header: Start, Pause, Resume, Cancel buttons (context-dependent)
- [x] Start: visible when status=approved
- [x] Pause: visible when status=executing
- [x] Resume: visible when status=paused
- [x] Cancel: visible when status=executing|paused
- [x] Confirmation dialog for destructive actions (cancel)
- [x] Optimistic UI update + revert on error

## T2. Intervention Dialog

- [x] Create `apps/web/src/components/views/missions/intervention-dialog.tsx`
- [x] Modal with: intervention type selector (direction_change, add_scope, remove_scope, reprioritize)
- [x] Text area for description of the change
- [x] Submit → POST /api/missions/:id/intervene
- [x] Show result: modified tasks, new tasks, removed tasks

## T3. Agent Messaging

- [x] In live agent view, add text input to send message to running agent
- [x] Submit → POST /api/agents/:id/send
- [x] Show sent message in agent stream (user message format)
- [x] Useful for mid-task guidance: "also handle the edge case where..."

## T4. Mission Event Timeline

- [x] Create `apps/web/src/components/views/missions/event-timeline.tsx`
- [x] Vertical timeline of all mission events (task started, completed, failed, milestone reached, validation, interventions, orchestrator decisions)
- [x] Each event: timestamp, type icon, description, expandable details
- [x] Auto-scroll to latest, option to scroll through history
- [x] Filter by event type

## T5. Tests

- [x] Component test: control buttons show correct states
- [x] Component test: intervention dialog submission
- [x] Component test: event timeline renders events correctly

---

Total Estimate: 2 days
