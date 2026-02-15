# E10-S03: Tasks

## T1: Create keepalive endpoint

- [x] Create or extend `apps/api/src/routes/sandbox.ts`
- [x] Register POST `/api/sandbox/:id/keepalive`
- [x] Authenticate request and validate sandbox access
- [x] Call sandbox provider SDK to extend timeout (e.g., E2B: `sandbox.setTimeout(30 * 60 * 1000)`)
- [x] Return `{ status: "extended", expiresAt: <timestamp> }`
- [x] Handle errors: sandbox not found, provider error, already expired

## T2: Create env endpoint

- [x] Register GET `/api/sandbox/:id/env`
- [x] Authenticate request and validate sandbox access
- [x] Retrieve environment variables from sandbox provider
- [x] Filter sensitive env vars (exclude secrets, tokens) before returning
- [x] Return `{ env: { [key: string]: string } }`
- [ ] Cache env vars briefly to avoid repeated SDK calls

## T3: Wire terminal activity to keepalive

- [x] In terminal panel component: track terminal activity (keystrokes, output)
- [x] On activity: call keepalive endpoint (debounced, max once per minute)
- [x] Use `useMemo` or `useRef` for debounce timer to avoid re-renders
- [x] Stop keepalive calls when terminal disconnects
- [x] Log keepalive calls for monitoring
