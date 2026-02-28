# Fennec v3 — Project Management

## Overview

Transform Fennec v3 from a CLI-first orchestrator into an AI engineering platform with a conversational core. The web frontend is being rewritten from Vite SPA to Next.js 15 App Router with chat-driven SDLC, visual engineering, and real-time agent streaming.

## Phases

| Phase | Name | Epics | Sprints | Status |
|-------|------|-------|---------|--------|
| 1 | [Next.js Rewrite](./phase-1-nextjs-rewrite/README.md) | 7 | 5 | Planned |
| 2 | [Missions Parity](./phase-2-missions-parity/README.md) | 5 | 3 | Planned |

## Key Decisions

All architectural decisions are logged in the Fennec daemon DB and documented in `docs/architecture/next-js-rewrite.md`. Key choices:

1. Next.js 15 App Router replaces Vite SPA
2. Hono daemon stays separate at :4567 — Next.js is UI only
3. Chat powered by `agent-claude-code` plugin (NOT direct Anthropic API)
4. AI-adaptive PM depth (conductor classification from zeroshot)
5. Three-column layout: nav, main content, universal context panel
6. Planning mode (default) vs execution mode (user-activated) guardrails

## Reference Projects

| Project | What We Take |
|---------|-------------|
| chorus | SDLC workflow, kanban, elaboration, DAG |
| sf-builder | Chat layout, SSE streaming, markdown rendering |
| terragon-labs | Agent output rendering, collapsible tool groups |
| zeroshot | Conductor classification, guardrails, validation |
| vibe-kanban | Drag-drop kanban, diff viewer |
| fennec-v2 | PM hierarchy methodology |
| agent-orchestrator | Activity detection, PostToolUse hooks |
