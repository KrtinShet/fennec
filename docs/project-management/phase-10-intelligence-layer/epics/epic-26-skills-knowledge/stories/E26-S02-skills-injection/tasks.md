# E26-S02: Tasks

## T1: Skills Loading in Turn Processor

- [ ] In `turn-processor.ts`, after resolving thread/repo credentials, load effective skills: `getEffectiveSkills({ db, workspaceId, projectId })`
- [ ] Format skills as a structured prompt section (like CLAUDE.md)
- [ ] Append to the agent's system prompt or prompt prefix

## T2: Skills Loading in Queue Processor

- [ ] Same as T1 but in `queue.ts` for task execution flow
- [ ] Load skills and append to task prompt

## T3: Skills Prompt Formatting

- [ ] Create `apps/api/src/prompts/skills-context.ts`
- [ ] `buildSkillsPrompt(skills: Skill[])`: format skills into structured text
- [ ] Group by type: instructions first, then rules, then templates
- [ ] Include skill name for traceability

## T4: Daemon Integration

- [ ] Pass formatted skills text as part of the daemon message
- [ ] In daemon adapter (Claude), append skills to `--append-system-prompt`
- [ ] For other adapters, include in prompt prefix

## T5: Testing

- [ ] Test: skills loaded and formatted correctly
- [ ] Integration test: agent receives skills in system prompt
- [ ] Test: disabled skills are excluded
