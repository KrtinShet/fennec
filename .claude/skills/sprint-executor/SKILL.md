---
name: sprint-executor
description: Use when executing stories, epics, or sprints from docs/project-management/. Triggers on "execute E38-S01", "work on sprint 20", "implement this story", "run the sprint plan". Covers full lifecycle from reading plan docs through implementation to status updates across all locations.
---

# Sprint Executor

## Overview

Execute planned work (stories, epics, sprints) from `docs/project-management/` with full lifecycle discipline. Read everything first. Implement with agent teams. Verify against acceptance criteria. Update every status location. Leave no README behind.

## When to Use

- User says "execute", "work on", "implement", "run" referencing a story/epic/sprint ID
- User points at a story/epic/sprint folder and asks to build it
- User says "start sprint X" or "pick up where we left off"

Do NOT use for: creating new plans (use `project-planning`), updating status only (do it inline), or research/exploration tasks.

## The Five Phases

```dot
digraph executor {
  "RECON" [shape=doublecircle];
  "PLAN" [shape=box];
  "EXECUTE" [shape=box];
  "VERIFY" [shape=box];
  "CLOSE" [shape=doublecircle];
  "Fix failures" [shape=box];

  "RECON" -> "PLAN";
  "PLAN" -> "EXECUTE";
  "EXECUTE" -> "VERIFY";
  "VERIFY" -> "CLOSE" [label="all pass"];
  "VERIFY" -> "Fix failures" [label="criteria fail"];
  "Fix failures" -> "VERIFY";
}
```

**Every phase is mandatory. No skipping. No reordering.**

---

## Phase 1: RECON (Read Everything)

**Before touching any code, read ALL documentation for the work in scope.**

### For a single story:

1. Read the story's `README.md` — understand goal, deliverables, dependencies, status
2. Read the story's `tasks.md` — understand every task group and subtask
3. Read the story's `acceptance.md` — understand every acceptance criterion
4. Read the parent epic's `README.md` — understand where this story fits
5. Read the parent epic's `stories/README.md` — see sibling stories and their status
6. Check dependencies — if this story depends on others, verify they are Done

### For an epic:

1. Read the epic's `README.md` — stories table, progress snapshot, dependencies
2. Read the epic's `stories/README.md` — index of all stories with status
3. For EVERY story in the epic: read its README.md, tasks.md, acceptance.md
4. Read the sprint README(s) covering this epic
5. Read the execution plan if one exists

### For a sprint:

1. Read the sprint's `README.md` — committed stories, exit criteria
2. Read the sprint's `execution-plan.md` — day-wise sequencing, parallel tracks
3. For EVERY story in the sprint: follow the single-story recon above
4. Read each parent epic's README for context

### Output of RECON:

After reading, you MUST have a clear mental model of:

- Which stories are independent (can run in parallel)
- Which stories have dependencies (must run sequentially)
- What each story's acceptance criteria require
- Current status of all items (what's already Done vs Not Started)

**STOP if dependencies aren't met.** If story X depends on story Y and Y is Not Started, flag this to the user. Do not proceed with X.

---

## Phase 2: PLAN (Team Composition)

**Decide how to parallelize work using agent teams.**

### Decision flow:

```dot
digraph plan {
  "How many independent stories?" [shape=diamond];
  "Work solo" [shape=box];
  "Spawn agent team" [shape=box];
  "1 story" [shape=ellipse];
  "2+ stories" [shape=ellipse];

  "How many independent stories?" -> "1 story" [label="one"];
  "How many independent stories?" -> "2+ stories" [label="multiple"];
  "1 story" -> "Work solo";
  "2+ stories" -> "Spawn agent team";
}
```

### Solo execution (1 story):

No team needed. Proceed directly to Phase 3.

### Team execution (2+ independent stories):

1. Use `TeamCreate` to create a team
2. Create `TaskCreate` entries for each story
3. Spawn workers via `Task` tool with `team_name` parameter — one worker per independent track
4. Each worker receives: story path, and instructions to follow the EXECUTE and VERIFY phases below
5. Lead coordinates: monitors progress, commits completed work, handles blockers
6. Sequential stories queue behind their blockers — only start when dependency is Done

### Team structure:

```
Lead (you — coordinator)
├── worker-1  → Story A (independent)
├── worker-2  → Story B (independent)
└── worker-3  → Story C (independent, or queued behind A)
```

### Rules:

- **Max 4 concurrent workers** — more causes file conflicts
- **Never assign two workers to the same file** — check for overlapping deliverables
- **Commit per story** — lead commits each worker's completed story before starting the next
- **Workers use `general-purpose` subagent_type** — they need full read/write/bash access

---

## Phase 3: EXECUTE (Per Story)

**Each story follows this exact sequence. No shortcuts.**

### Step 1: Mark story In Progress

Update the story's `README.md` status field:

```
- Status: In Progress
```

### Step 2: Work through tasks.md

For each task group (T1, T2, T3...):

1. Read the subtasks
2. Implement each subtask
3. **Check off each subtask as you complete it** — edit `tasks.md` to change `- [ ]` to `- [x]`
4. Move to next task group

### Step 3: Run verification

After all tasks are implemented:

```bash
pnpm typecheck && pnpm test && pnpm build
```

Fix any failures before proceeding.

### Step 4: Commit the story's code

One bite-size commit per story. Message format:

```
feat(<scope>): <what the story delivers>
```

---

## Phase 4: VERIFY (Against Acceptance Criteria)

**This is a hard gate. No story is Done until every acceptance criterion passes.**

### Per story:

1. Open `acceptance.md`
2. For EACH criterion:
   - Verify the criterion is met (run code, check output, inspect files)
   - If criterion includes a testable assertion, run it
   - **Check off the criterion** — edit `acceptance.md` to change `- [ ]` to `- [x]`
3. If ANY criterion fails:
   - Fix the implementation
   - Re-run `pnpm typecheck && pnpm test && pnpm build`
   - Re-verify the criterion
   - Do NOT proceed until all criteria pass

### Per sprint (if executing a full sprint):

After all stories pass individual verification:

1. Open the sprint's `README.md`
2. Check each Exit Criteria item
3. Check off each item in the sprint README

**NEVER mark a story Done if acceptance criteria have unchecked items.**

---

## Phase 5: CLOSE (Update ALL Status Locations)

**This is where agents consistently fail. Follow this checklist EXACTLY.**

### Per completed story — the 7-location update:

You MUST update ALL of the following. Missing even one is a failure.

| #   | File                                 | What to update                                           |
| --- | ------------------------------------ | -------------------------------------------------------- |
| 1   | `story-*/README.md`                  | Change `Status: In Progress` → `Status: Done`            |
| 2   | `story-*/tasks.md`                   | All subtasks checked `[x]` (should be done from Phase 3) |
| 3   | `story-*/acceptance.md`              | All criteria checked `[x]` (should be done from Phase 4) |
| 4   | `stories/README.md` (epic level)     | Update story's row: Status column → `Done`               |
| 5   | `epic-*/README.md` Stories table     | Update story's row: Status column → `Done`               |
| 6   | `epic-*/README.md` Progress Snapshot | Check off the story: `- [ ]` → `- [x]`                   |
| 7   | Sprint `execution-plan.md`           | Check off the story entry: `- [ ]` → `- [x]`             |

### Add verification snapshot to story README:

Append to the story's README.md:

```markdown
## Verification Snapshot (YYYY-MM-DD)

- Implemented in: `<key file paths>`
- Tests pass: `pnpm test` (<N> tests passing)
- Build clean: `pnpm build` (no errors)
- Acceptance: all criteria verified
```

### Per completed epic (all stories Done):

| #   | File                            | What to update                            |
| --- | ------------------------------- | ----------------------------------------- |
| 1   | `epic-*/README.md`              | All Progress Snapshot items checked `[x]` |
| 2   | `epics/README.md` (phase level) | Update epic's row: Status column → `Done` |

### Per completed sprint (all committed stories Done):

| #   | File                               | What to update                            |
| --- | ---------------------------------- | ----------------------------------------- |
| 1   | `sprint-*/README.md`               | Change `Status: Planned` → `Status: Done` |
| 2   | `sprint-*/README.md` Exit Criteria | All items checked `[x]`                   |
| 3   | `sprints/README.md` (phase level)  | Update sprint's row: Status → `Done`      |

### Per completed phase (all epics Done):

| #   | File                                | What to update                    |
| --- | ----------------------------------- | --------------------------------- |
| 1   | Phase `README.md` Success Criteria  | All items checked `[x]`           |
| 2   | `docs/project-management/README.md` | Update phase row: Status → `Done` |

### Final sweep:

**MANDATORY.** Run after all status updates:

```bash
grep -r "Not Started" docs/project-management/<phase-dir>/
grep -r "In Progress" docs/project-management/<phase-dir>/
```

If either grep returns results for work you completed, you missed a status update. Fix it.

---

## Red Flags — STOP and Recheck

If you catch yourself thinking any of these, STOP:

| Thought                                 | Reality                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------ |
| "I'll update status later"              | You will forget. Update NOW, in Phase 5.                                 |
| "I read the epic README, that's enough" | You must read EVERY story's README, tasks.md, AND acceptance.md.         |
| "Status is just bookkeeping"            | Status consistency across 7 locations IS the deliverable alongside code. |
| "I'll work sequentially, it's simpler"  | If stories are independent, you MUST use agent teams.                    |
| "The acceptance criteria are obvious"   | Read them. Verify each one. Check them off.                              |
| "I already updated the story README"    | Did you update the OTHER 6 locations? Check the table.                   |
| "grep verification is overkill"         | It catches the updates you forgot. Run it.                               |
| "This story is too small for all this"  | Every story follows the same 5 phases. No exceptions.                    |

---

## Quick Reference

```
RECON:   Read ALL READMEs, tasks.md, acceptance.md for every story in scope
PLAN:    Independent stories → agent teams. Sequential → queue behind blockers.
EXECUTE: Mark In Progress → implement tasks → check off subtasks → typecheck/test/build → commit
VERIFY:  Check EVERY acceptance criterion → check them off → fix failures → re-verify
CLOSE:   7-location update per story → verification snapshot → epic/sprint/phase rollups → grep sweep
```
