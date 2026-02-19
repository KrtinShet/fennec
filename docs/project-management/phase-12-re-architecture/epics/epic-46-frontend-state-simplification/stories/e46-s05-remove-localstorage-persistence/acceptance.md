# E46-S05 Acceptance Criteria

## Functional Requirements

### 1. User Preferences API Exists

- **Criterion**: `GET /api/user-preferences` and `PATCH /api/user-preferences` respond correctly
- **Verification**:
  ```bash
  curl http://localhost:8889/api/user-preferences -H "Cookie: better-auth.session_token=<token>"
  # Returns: { "currentWorkspaceId": "ws-123", "sidebarCollapsed": false, "theme": "dark" }
  curl -X PATCH http://localhost:8889/api/user-preferences \
    -H "Cookie: better-auth.session_token=<token>" \
    -H "Content-Type: application/json" \
    -d '{"sidebarCollapsed": true}'
  # Returns: 200 OK with updated preferences
  ```

### 2. Preferences Persist Across Sessions

- **Criterion**: Workspace selection and sidebar state survive browser close/reopen
- **Verification**:
  - Select workspace, toggle sidebar → close browser
  - Open browser again, navigate to app → same workspace selected, sidebar state preserved

### 3. Preferences Sync Across Devices

- **Criterion**: Preferences set on Device A appear on Device B when logged in as same user
- **Verification**:
  - Sign in on two different browsers with same account
  - Change workspace on Browser A
  - Reload Browser B → same workspace selected

### 4. No localStorage References in Frontend

- **Criterion**: Zero `localStorage` usage in `apps/web/src/`
- **Verification**:
  - `grep -r 'localStorage' apps/web/src/` → zero results
  - `grep -r 'sessionStorage' apps/web/src/store/` → zero results

### 5. Preferences Load Before First Render

- **Criterion**: No flash of wrong workspace on page load
- **Verification**:
  - Reload page with selected workspace
  - Observe: loading skeleton → correct workspace appears (no flash of "no workspace")

## Data Requirements

### 6. user_preferences Table Created

- **Criterion**: `user_preferences` table exists in database
- **Verification**:
  - `pnpm db:studio` → see `user_preferences` table
  - Columns: `user_id`, `current_workspace_id`, `sidebar_collapsed`, `theme`, `updated_at`

### 7. Defaults Applied for New Users

- **Criterion**: New user account gets default preferences without error
- **Verification**:
  - Create new account → `GET /api/user-preferences` returns `{ sidebarCollapsed: false, theme: "dark", currentWorkspaceId: null }`

## Code Quality Requirements

### 8. TypeScript Strict

- **Criterion**: `pnpm typecheck` passes
- **Verification**: Zero type errors in `apps/api/src/services/user-preferences.ts`, `apps/api/src/routes/user-preferences.ts`, `apps/web/src/api/user-preferences.ts`

## Testing Checklist

- [ ] `user_preferences` table in database
- [ ] `GET /api/user-preferences` returns correct data
- [ ] `PATCH /api/user-preferences` updates correctly
- [ ] Preferences hydrate session store on app load
- [ ] Store changes sync to server (debounced 500ms)
- [ ] Zero localStorage calls in frontend
- [ ] Cross-device sync verified manually
- [ ] `pnpm typecheck` clean
- [ ] `pnpm build` clean
- [ ] `pnpm test` green
