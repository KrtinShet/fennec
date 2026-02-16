# E26: Skills & Knowledge System

## Overview

Build a workspace-level skills and knowledge system that allows users to define reusable instructions, rules, and templates that agents follow during execution. Skills inject into the agent's system prompt at spawn time. Knowledge documents provide reference materials agents can access. Together, they make Fennec agents workspace-aware and customizable without modifying agent code.

## Priority

HIGH -- Most impactful for agent quality and workspace customization.

## Dependencies

- E28-S01 (Settings Backend Persistence) -- workspace settings integration for storing skill preferences

## Stories

| ID      | Story                                                                               | Estimate       | Status      |
| ------- | ----------------------------------------------------------------------------------- | -------------- | ----------- |
| E26-S01 | [Skills Schema & CRUD API](./stories/E26-S01-skills-schema-api/README.md)           | Week 5 Day 1-3 | Not Started |
| E26-S02 | [Skills Injection into Agent Context](./stories/E26-S02-skills-injection/README.md) | Week 5 Day 3-5 | Not Started |
| E26-S03 | [Skills Management UI](./stories/E26-S03-skills-ui/README.md)                       | Week 6 Day 1-3 | Not Started |
| E26-S04 | [Knowledge Base Foundation](./stories/E26-S04-knowledge-base/README.md)             | Week 7 Day 1-3 | Not Started |

## Sprint Coverage

- SPR-14 (Skills & MCP): E26-S01, E26-S02, E26-S03
- SPR-15 (Knowledge & Integrations): E26-S04

## Technical Notes

- Skills have three types: instruction (general guidance), rule (hard constraints), template (reusable patterns)
- Skills can be scoped to workspace, project, or agent type level
- Project-level skills can override workspace-level skills
- Knowledge documents support markdown, API schemas, code snippets, and URLs
- Skills are formatted as structured sections in the agent's system prompt (similar to CLAUDE.md)
- Token limits apply: skills and knowledge are truncated to fit within prompt budget
