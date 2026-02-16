# E28-S01 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Settings persist to the database

- [ ] Changing a setting in the UI saves it to the `workspace_settings` table
- [ ] Refreshing the page or opening on another device shows the saved settings
- [ ] Settings no longer depend on localStorage

### AC2: Agent dispatch uses backend settings

- [ ] The default model from workspace settings is used when spawning agents (no model override)
- [ ] The default harness from workspace settings determines which adapter is used
- [ ] Agent config (retries, timeout, cost limit) is read from backend during task execution

### AC3: Budget fields are persisted

- [ ] Budget controls (daily/weekly/monthly limits, hard stop, auto downgrade) save to the workspace table
- [ ] Budget values are available via `GET /workspaces/:id` and `GET /workspaces/:id/settings`
