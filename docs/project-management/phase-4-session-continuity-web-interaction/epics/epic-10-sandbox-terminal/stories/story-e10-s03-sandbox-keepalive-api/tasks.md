# E10-S03: Tasks

## T1: Create keepalive endpoint

- [ ] Create or extend `apps/api/src/routes/sandbox.ts`
- [ ] Register POST `/api/sandbox/:id/keepalive`
- [ ] Authenticate request and validate sandbox access
- [ ] Call sandbox provider SDK to extend timeout (e.g., E2B: `sandbox.setTimeout(30 * 60 * 1000)`)
- [ ] Return `{ status: "extended", expiresAt: <timestamp> }`
- [ ] Handle errors: sandbox not found, provider error, already expired

## T2: Create env endpoint

- [ ] Register GET `/api/sandbox/:id/env`
- [ ] Authenticate request and validate sandbox access
- [ ] Retrieve environment variables from sandbox provider
- [ ] Filter sensitive env vars (exclude secrets, tokens) before returning
- [ ] Return `{ env: { [key: string]: string } }`
- [ ] Cache env vars briefly to avoid repeated SDK calls

## T3: Wire terminal activity to keepalive

- [ ] In terminal panel component: track terminal activity (keystrokes, output)
- [ ] On activity: call keepalive endpoint (debounced, max once per minute)
- [ ] Use `useMemo` or `useRef` for debounce timer to avoid re-renders
- [ ] Stop keepalive calls when terminal disconnects
- [ ] Log keepalive calls for monitoring
