# Phase 7 Epics

## Epic Index

| ID  | Epic                                                                         | Stories | Priority | Status      |
| --- | ---------------------------------------------------------------------------- | ------- | -------- | ----------- |
| E15 | [Mock-to-Real API Migration](./epic-15-mock-to-real-api-migration/README.md) | 3       | MEDIUM   | Not Started |
| E16 | [Thread View Redesign](./epic-16-thread-view-redesign/README.md)             | 3       | HIGH     | Not Started |
| E17 | [Command Bar](./epic-17-command-bar/README.md)                               | 2       | MEDIUM   | Not Started |

## Dependency Graph

```
E15 (Mock-to-Real API Migration) -- depends on E03 (API services)
E16 (Thread View Redesign) -- depends on E09 (chat components), E10 (terminal panel)
E17 (Command Bar) -- no dependencies (standalone)
```

E15 can begin as soon as API services from Phase 1 are stable. E16 requires chat and terminal components from Phase 4. E17 is fully independent and can be developed in parallel.
