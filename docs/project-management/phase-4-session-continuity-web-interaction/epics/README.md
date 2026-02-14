# Phase 4 Epics

## Epic Index

| ID  | Epic                                                                                     | Stories | Priority | Status      |
| --- | ---------------------------------------------------------------------------------------- | ------- | -------- | ----------- |
| E08 | [Session Continuity Model](./epic-08-session-continuity-model/README.md)                 | 3       | HIGH     | Not Started |
| E09 | [Web-Based Conversational Agent Chat](./epic-09-web-conversational-agent-chat/README.md) | 4       | HIGH     | Not Started |
| E10 | [Sandbox Terminal (Web)](./epic-10-sandbox-terminal/README.md)                           | 3       | MEDIUM   | Not Started |

## Dependency Graph

```
E02 (Daemon) [Phase 1]  +  E03 (API Services) [Phase 1]
 └──────────────────────────> E08 (Session Continuity Model)
                               └──> E09 (Web Conversational Agent Chat)
                                      └──> E10 (Sandbox Terminal)

E04 (Realtime) [Phase 2]
 └──> E09 (Web Conversational Agent Chat)
 └──> E10 (Sandbox Terminal)

E01 (Sandbox) [Phase 1]
 └──> E10 (Sandbox Terminal)
```

E08 builds on Phase 1's daemon and API services. E09 requires both E08 (session model) and E04 (realtime streaming from Phase 2). E10 requires E04 (realtime) and E01 (sandbox) for PTY proxy.
