# E04-S03 Task Breakdown

## T1. Control Buttons

- [ ] Add to mission header: Start, Pause, Resume, Cancel buttons (context-dependent)
- [ ] Start: visible when status=approved
- [ ] Pause: visible when status=executing
- [ ] Resume: visible when status=paused
- [ ] Cancel: visible when status=executing|paused
- [ ] Confirmation dialog for destructive actions (cancel)
- [ ] Optimistic UI update + revert on error

## T2. Intervention Dialog

- [ ] Create `apps/web/src/components/views/missions/intervention-dialog.tsx`
- [ ] Modal with: intervention type selector (direction_change, add_scope, remove_scope, reprioritize)
- [ ] Text area for description of the change
- [ ] Submit → POST /api/missions/:id/intervene
- [ ] Show result: modified tasks, new tasks, removed tasks

## T3. Agent Messaging

- [ ] In live agent view, add text input to send message to running agent
- [ ] Submit → POST /api/agents/:id/send
- [ ] Show sent message in agent stream (user message format)
- [ ] Useful for mid-task guidance: "also handle the edge case where..."

## T4. Mission Event Timeline

- [ ] Create `apps/web/src/components/views/missions/event-timeline.tsx`
- [ ] Vertical timeline of all mission events (task started, completed, failed, milestone reached, validation, interventions, orchestrator decisions)
- [ ] Each event: timestamp, type icon, description, expandable details
- [ ] Auto-scroll to latest, option to scroll through history
- [ ] Filter by event type

## T5. Tests

- [ ] Component test: control buttons show correct states
- [ ] Component test: intervention dialog submission
- [ ] Component test: event timeline renders events correctly

---

Total Estimate: 2 days
