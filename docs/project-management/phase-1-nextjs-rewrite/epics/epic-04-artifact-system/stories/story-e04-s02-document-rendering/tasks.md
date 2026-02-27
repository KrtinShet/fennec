# E04-S02 Tasks — Document Rendering + Persistence

**Estimate**: 8 hours (1.5 days)

---

## T1. Port MermaidRenderer

Copy `apps/web/src/components/MermaidRenderer.tsx` to the Next.js app.

- Ensure mermaid.js works with Next.js (use `dynamic()` import with `ssr: false`)
- Dark theme configuration already exists in the current component — preserve it
- Test with various diagram types: flowchart, sequence, class, ER, state, C4
- Handle rendering errors gracefully (show error message, not crash)

---

## T2. Markdown Document Renderer

Render markdown content in the artifact panel.

- Use the same `react-markdown` + `remark-gfm` setup from chat message rendering
- Support full GFM: headings, lists, tables, code blocks with syntax highlighting, links
- Add table of contents generation for long documents (auto-generated from headings)
- Scrollable content area within the panel

---

## T3. Document Persistence

Save and load documents via the daemon diagrams API.

- When AI generates an artifact in chat (diagram or spec), save it via `POST /api/diagrams`
- Load saved documents via `GET /api/diagrams/:id`
- Link documents to threads/messages via metadata fields
- Support all diagram types defined in schema: `mermaid`, `flow`, `architecture`, `flowchart`, `sequence`, `classDiagram`, `erDiagram`, `stateDiagram`, `c4`

---

## T4. Artifact from Chat

Bridge chat messages to the artifact panel.

- When a chat message contains a mermaid code block or a long markdown spec, show an "Open in panel" button
- Clicking the button opens the artifact in the universal context panel for better viewing and editing
- Detection heuristic: look for ` ```mermaid ` blocks or markdown content exceeding ~50 lines
- Button appears inline within the chat message, non-intrusively

---

## T5. Verification

- Mermaid diagrams render correctly in the artifact panel for all supported diagram types
- Markdown documents render with full GFM support (headings, lists, tables, code blocks)
- Documents save to the database via the diagrams API and reload correctly
- Chat messages with diagrams/specs show "Open in panel" button
- Panel handles loading and error states gracefully
