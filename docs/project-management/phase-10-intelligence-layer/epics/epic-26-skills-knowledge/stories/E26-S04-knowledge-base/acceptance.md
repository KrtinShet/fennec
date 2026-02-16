# E26-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can upload and manage knowledge documents per workspace

- [ ] Creating a document with title, content, and content type succeeds
- [ ] Listing documents for a workspace returns all documents with metadata
- [ ] Updating a document's content persists correctly
- [ ] Deleting a document removes it from subsequent list responses
- [ ] Documents can be scoped to a specific project (optional)

### AC2: Documents are injected into agent context at spawn time

- [ ] Agent context includes a "Reference Documents" section with relevant documents
- [ ] Documents are truncated to fit within token limits
- [ ] Most recent documents are prioritized when token budget is exceeded
- [ ] Documents from both workspace and project scope are included

### AC3: Knowledge tab in settings provides full document management

- [ ] Knowledge tab is visible in workspace settings
- [ ] Document list shows title, content type, token count, and date
- [ ] Users can paste text, import from URL, or upload markdown files
- [ ] Document viewer allows reading and editing existing documents
