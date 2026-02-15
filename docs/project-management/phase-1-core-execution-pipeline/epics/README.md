# Phase 1 Epics

## Epic Index

| ID  | Epic                                                                  | Stories | Priority | Status |
| --- | --------------------------------------------------------------------- | ------- | -------- | ------ |
| E01 | [Sandbox Package Implementation](./epic-01-sandbox-package/README.md) | 4       | HIGH     | Done   |
| E02 | [Daemon Package Implementation](./epic-02-daemon-package/README.md)   | 4       | HIGH     | Done   |
| E03 | [API Execution Services](./epic-03-api-execution-services/README.md)  | 4       | HIGH     | Done   |
| E04 | [Thread Turn Chat Architecture](./epic-04-thread-turn-chat/README.md) | 3       | HIGH     | Done   |

## Dependency Graph

```
E01 (Sandbox Package)
 └──> E02 (Daemon Package)
       └──> E03 (API Execution Services)
             └──> E04 (Thread Turn Chat Architecture)
```

E01 has no dependencies and is the starting point. E02 requires sandbox interfaces from E01. E03 wires both E01 and E02 into the API layer.
