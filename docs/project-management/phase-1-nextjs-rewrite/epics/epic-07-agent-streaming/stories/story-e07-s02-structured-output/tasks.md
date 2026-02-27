# E07-S02 Tasks — Structured Agent Output

## T1. Execution Message Context [x]

When rendering messages from an execution agent (vs chat agent), add visual distinction: subtle background color, "Execution" label, task ID reference. Reuse tool call renderers from E03-S03 but with execution-specific enhancements.

## T2. Progress Timeline [x]

Vertical timeline in left gutter connecting dots for each agent action. States:

- Spawned (circle)
- Tool call (dot)
- Tool call (dot)
- Completed/stuck (filled circle)

Shows elapsed time between events. Inspired by terragon-labs agent output rendering.

## T3. Error Blocks [x]

Agent errors render as red-bordered blocks with error message and context. Include "Retry" button that re-runs the failed step. Show full error output in expandable section.

## T4. Working Phase Grouping [x]

Group rapid-fire tool calls (Edit, Read, Bash in quick succession) under a "Working on T14..." collapsible. Show summary: "5 files edited, 2 tests run" when collapsed. Expand to see individual tool calls. Based on terragon-labs `groupParts` logic.

## T5. Status Updates [x]

When agent reports status (via `fennec_report_status`), show inline progress card: "Step 2 of 5: Running tests (45% complete)". Animate the progress bar.

## T6. Verification [x]

- Execution output renders with timeline, grouped tool calls, error blocks
- Progress updates show inline
- Visual distinction from chat messages

## Estimate

10 hours (1.5 days)
