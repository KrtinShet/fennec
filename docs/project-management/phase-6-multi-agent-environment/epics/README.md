# Phase 6 Epics

## Epic Index

| ID  | Epic                                                                                         | Stories | Priority | Status      |
| --- | -------------------------------------------------------------------------------------------- | ------- | -------- | ----------- |
| E13 | [Multi-Agent Support](./epic-13-multi-agent-support/README.md)                               | 4       | MEDIUM   | Not Started |
| E14 | [Environment & Credential Management](./epic-14-environment-credential-management/README.md) | 4       | MEDIUM   | Not Started |

## Dependency Graph

```
E02 (Daemon Package - Phase 1)
 └──> E13 (Multi-Agent Support)

E01 (Sandbox Package - Phase 1)
 └──> E14 (Environment & Credential Management)
       ↑
E03 (API Services - Phase 1)
```

E13 requires the daemon's existing Claude adapter to refactor into a pluggable interface. E14 requires sandbox and API infrastructure from Phase 1.
