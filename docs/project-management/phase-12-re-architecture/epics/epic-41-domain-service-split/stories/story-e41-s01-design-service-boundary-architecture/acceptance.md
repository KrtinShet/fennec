# E41-S01 Acceptance Criteria

- [x] `docs/system-design/service-boundary-map.md` lists every `apps/api/src/services/*.ts` file with its destination process
- [x] `docs/system-design/domain-service-split-adr.md` documents the 3-process decision with alternatives considered
- [x] DB connection pool sizes are documented and sum within Postgres `max_connections` budget
- [x] All pg NOTIFY channels for cross-process IPC are named and their payload schemas documented
- [x] Service discovery strategy for dev (env vars) and prod (K8s DNS) is documented
- [x] `.env.example` shows which env vars each process needs
- [x] No ambiguity about which files go where — every service file has a clear destination
- [x] ADR reviewed and approved before E41-S02 starts

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
