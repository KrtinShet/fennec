# E26-S02: Tasks

## T1: Skills Loading in Turn Processor

- [x] In `turn-processor.ts`, after resolving thread/repo credentials, load effective skills: `getEffectiveSkills({ db, workspaceId, projectId })`
- [x] Format skills as a structured prompt section (like CLAUDE.md)
- [x] Append to the agent's system prompt or prompt prefix

## T2: Skills Loading in Queue Processor

- [x] Same as T1 but in `queue.ts` for task execution flow
- [x] Load skills and append to task prompt

## T3: Skills Prompt Formatting

- [x] Create `apps/api/src/prompts/skills-context.ts`
- [x] `buildSkillsPrompt(skills: Skill[])`: format skills into structured text
- [x] Group by type: instructions first, then rules, then templates
- [x] Include skill name for traceability

## T4: Daemon Integration

- [x] Pass formatted skills text as part of the daemon message
- [x] In daemon adapter (Claude), append skills to `--append-system-prompt`
- [x] For other adapters, include in prompt prefix

## T5: Testing

- [x] Test: skills loaded and formatted correctly
- [x] Integration test: agent receives skills in system prompt
- [x] Test: disabled skills are excluded
