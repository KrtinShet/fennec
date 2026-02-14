# Phase 8 Epics

## Epic Index

| ID  | Epic                                                                   | Stories | Priority | Status      |
| --- | ---------------------------------------------------------------------- | ------- | -------- | ----------- |
| E18 | [Cost Intelligence](./epic-18-cost-intelligence/README.md)             | 3       | MEDIUM   | Not Started |
| E19 | [Brain Agent (Mission Decomposition)](./epic-19-brain-agent/README.md) | 3       | MEDIUM   | Not Started |
| E20 | [Flow Builder & Automations](./epic-20-flow-builder/README.md)         | 3       | LOW      | Not Started |

## Dependency Graph

```
E03 (API Execution Services) ──> E18 (Cost Intelligence)
E03 + E08 (Session Continuity) ──> E19 (Brain Agent)
E03 + E07 (GitHub Webhooks) ──> E20 (Flow Builder)
```

E18 and E19 can be developed in parallel during SPR-09. E20 follows in SPR-10 and builds on the execution and webhook foundations.
