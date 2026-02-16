# E28-S04 Task Breakdown

## T1: Event-to-Flow Matching

- [x] Add `findTriggeredFlows({ db, projectId, eventType })` function to flow service
- [x] Match flows where trigger node has `triggerType: "event"` and `eventType` matches the webhook event
- [x] Support event types: `pr_opened`, `pr_updated`, `pr_merged`, `push`, `issue_opened`, `check_run_completed`

## T2: Webhook-Flow Bridge

- [x] Modify `apps/api/src/services/github-webhook.ts` — after processing each event, call `findTriggeredFlows()` for matching flows
- [x] For each matching flow, call `triggerFlowRun()` with the webhook payload as input context
- [x] Log trigger events in `integration_event_log`
- [x] Handle errors: failed flow triggers should not break webhook processing (fire-and-forget)

## T3: Flow Template Seeding

- [x] Create seed data for `flow_template` table with default templates:
  - Code Review: trigger on PR open → fetch diff → ai_step (review) → post GitHub comment
  - CI Monitor: trigger on check_run completed → condition (failed?) → send notification
  - Sprint Analyzer: manual trigger → gather sprint data → ai_step (retrospective) → save
- [x] Add seed migration or startup seed function

## T4: Testing

- [x] Test: PR opened → matching flow triggers and runs
- [x] Test: no matching flow → webhook processes normally without error
- [x] Test: flow template seeding populates templates correctly

---

Total Estimate: 2 days
