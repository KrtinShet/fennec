# E24-S01 Task Breakdown

## T1: Skills Resolver

- [x] Create `apps/api/src/services/skills-resolver.ts` with a `resolveSkills()` function that accepts `{ workspaceId, projectId? }` and returns an ordered list of active skills (type: rule, instruction, template)
- [x] Query workspace-level skills, then overlay project-level overrides (project skills take precedence over workspace skills with the same slug)
- [x] Filter to only `enabled: true` skills; sort by `priority` descending
- [x] Add type definitions for `ResolvedSkill` in `apps/api/src/services/types.ts`

## T2: Context Compiler Core

- [x] Create `apps/api/src/services/context-compiler.ts` with the main `compileContext()` function
- [x] Define `CompileContextInput` type: `{ workspaceId, projectId, threadId?, taskId?, model, tokenBudget? }`
- [x] Define `CompiledContext` output type: `{ systemPrompt: string, tokenCount: number, sections: string[] }`
- [x] Implement prompt assembly in this order: (1) agent identity preamble, (2) workspace skills/rules, (3) project context (repo URL, tech stack, directory structure), (4) thread context (current task description, recent thread messages as summary), (5) knowledge docs
- [x] Each section is independently rendered to a string, then concatenated with section headers

## T3: Token Budget Management

- [x] Add a `MODEL_TOKEN_LIMITS` constant map: `{ sonnet: 180000, opus: 180000, haiku: 180000, gemini: 100000, codex: 100000, ... }`
- [x] Implement `fitToTokenBudget()` that accepts assembled sections and a token limit, then truncates from the bottom up (knowledge docs truncated first, then thread history, then project context; skills/rules are never truncated)
- [x] Use a fast token estimator (4 chars per token heuristic, configurable) to avoid external dependencies
- [x] Log a warning when truncation occurs, including which sections were trimmed

## T4: Project Context Builder

- [x] Create a `buildProjectContext()` helper that fetches from the `repository` table: repo URL, default branch, tech stack metadata
- [x] Include recent commit summaries if available (last 5 commits from `repository.lastCommits` or similar cached field)
- [x] Include directory structure summary if stored (from sandbox setup script output)
- [x] Gracefully return an empty section if project has no linked repository

## T5: Thread Context Builder

- [x] Create a `buildThreadContext()` helper that fetches the current task (if `taskId` provided) and its description, acceptance criteria, and dependencies
- [x] For long threads (>20 messages), include only the last 10 messages as summary context rather than the full conversation
- [x] For task execution threads, include the task's `dependsOn` resolved names so the agent knows what was already completed

## T6: Integration into Dispatch Pipelines

- [x] Modify `apps/api/src/services/turn-processor.ts` — before writing to the daemon socket, call `compileContext()` and include the resulting `systemPrompt` in the daemon message payload
- [x] Modify `apps/api/src/services/queue.ts` — same integration for task queue dispatch
- [x] Ensure the compiled context is logged (at debug level) for troubleshooting

## T7: Testing

- [x] Unit test `resolveSkills()` — workspace-only, project override, empty skills
- [x] Unit test `compileContext()` — verify section ordering, verify all sections present
- [x] Unit test `fitToTokenBudget()` — verify truncation order, verify skills are never truncated
- [x] Unit test `buildProjectContext()` — with and without repository
- [x] Unit test `buildThreadContext()` — short thread, long thread truncation, task thread

---

Total Estimate: 3 days
