# E26-S04: Tasks

## T1: Database Schema

- [ ] Create `knowledge_document` table in `packages/db/src/schema/knowledge.ts`: id, workspaceId, projectId (nullable), title, content, contentType (markdown | api_schema | code_snippet | url), sourceUrl (nullable), status (active | processing | error), tokenCount, createdAt, updatedAt
- [ ] Export from `@fennec/db`
- [ ] Run `pnpm db:push` to push schema

## T2: API Service & Routes

- [ ] Create `apps/api/src/services/knowledge.ts`: CRUD for documents
- [ ] Create `apps/api/src/routes/knowledge.ts`
- [ ] `GET /workspaces/:id/knowledge` -- list documents
- [ ] `POST /workspaces/:id/knowledge` -- create document (text content or URL)
- [ ] `PUT /knowledge/:id` -- update
- [ ] `DELETE /knowledge/:id` -- delete
- [ ] `GET /knowledge/:id/content` -- get full content

## T3: Knowledge Context Injection

- [ ] At agent spawn, load relevant knowledge documents for the workspace/project
- [ ] Truncate to fit within token limits (prioritize by relevance -- for now, most recent)
- [ ] Include as a "Reference Documents" section in agent context

## T4: Knowledge Management UI

- [ ] Add "Knowledge" tab in settings
- [ ] Document list with title, type, size, date
- [ ] Upload form: paste text, import from URL, or file upload (markdown)
- [ ] Document viewer/editor

## T5: Testing

- [ ] Test: document CRUD
- [ ] Test: documents injected into agent context
