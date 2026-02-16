# E26-S04: Knowledge Base Foundation

## Description

Upload documents and reference materials that agents can access during execution. Knowledge documents are workspace-scoped (with optional project scoping) and support markdown, API schemas, code snippets, and URLs. Documents are injected into agent context at spawn time, prioritized by recency and truncated to fit within token limits.

## Sprint

SPR-15 (Week 7 Day 1-3)

## Dependencies

- E26-S02 (Skills Injection) -- shares the same context injection pipeline

## Deliverables

- `knowledge_document` database table
- Knowledge service with CRUD operations
- REST API routes for knowledge management
- Knowledge context injection at agent spawn
- Knowledge management UI tab in settings

## Files Modified/Created

- `packages/db/src/schema/knowledge.ts` (new)
- `apps/api/src/services/knowledge.ts` (new)
- `apps/api/src/routes/knowledge.ts` (new)
- `apps/api/src/prompts/knowledge-context.ts` (new)
- `apps/web/src/api/knowledge.ts` (new)
- `apps/web/src/components/settings/knowledge-tab.tsx` (new)
