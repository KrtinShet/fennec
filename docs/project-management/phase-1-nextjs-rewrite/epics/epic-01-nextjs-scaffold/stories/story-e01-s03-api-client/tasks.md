# E01-S03 Tasks — API Client Layer + Real-time Hooks

**Estimate:** 8 hours (1 day)

## T1. API Client

- Create `lib/api.ts` — typed fetch wrapper for all daemon endpoints
- Cover all resources: projects, tasks, agents, ideas, proposals, diagrams, costs, decisions, knowledge, events, workflows
- Port from `apps/web/src/lib/api.ts` and adapt for Next.js (usable server-side in RSC or client-side)
- Use the daemon base URL from environment variable (`NEXT_PUBLIC_DAEMON_URL` defaulting to `http://localhost:4567`)

## T2. React Query Setup

- Install `@tanstack/react-query`
- Create `QueryClientProvider` in root layout
- Create typed query hooks: `useProjects`, `useTasks`, `useAgents`, `useIdeas`, `useProposals`, `useCosts`, `useDecisions`, `useDiagrams`, `useKnowledge`, `useEvents`, `useWorkflows`
- Configure default stale time and refetch intervals

## T3. Real-time Events Hook

- Port `apps/web/src/hooks/use-daemon-events.ts`
- WebSocket connection to `ws://localhost:4567/ws/events`
- Automatic reconnection with exponential backoff
- Event callback system with typed event payloads
- Create `useDaemonEvents(callback)` hook

## T4. Polling Fallback

- Port `apps/web/src/hooks/use-polling.ts` as fallback for when WebSocket is unavailable
- Configurable interval per resource
- Automatic switch to polling when WebSocket connection fails

## T5. Verification

- API client can fetch projects list from running daemon
- WebSocket hook receives events in real-time
- React Query hooks cache and invalidate correctly
- Polling fallback activates when WebSocket is down
