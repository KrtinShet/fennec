# E01-S03 Acceptance Criteria — API Client Layer + Real-time Hooks

- [x] API client has typed methods for all daemon endpoints listed in CLAUDE.md
- [x] React Query hooks provide loading/error/data states for all resources
- [x] WebSocket hook connects to daemon and receives real-time events
- [x] Polling fallback works when WebSocket is unavailable
- [x] All hooks work in both client components and can be called from server components via the API client
- [x] Build passes: `pnpm build --filter @fennec/web-next`
