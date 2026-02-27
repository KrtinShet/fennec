# E04-S03 Tasks — Interactive Artifact Editing

**Estimate**: 6 hours (1 day)

---

## T1. Diagram Editor

Port `apps/web/src/components/DiagramEditor.tsx` to the Next.js artifact panel.

- Textarea-based editor with live Mermaid preview
- Split view layout: code editor on left, rendered diagram on right
- Auto-save on blur or after 2-second debounce (saves draft to localStorage)
- Syntax error feedback: show mermaid parse errors inline below the editor
- Preserve dark theme compatibility

---

## T2. Markdown Editor

Build a markdown editor for documents in the artifact panel.

- Textarea with live preview (side-by-side or toggle mode)
- Could use a simple CodeMirror/Monaco setup or plain textarea with preview toggle
- Toolbar buttons: bold, italic, heading, code block, list, link
- Preview uses the same markdown renderer from E04-S02 for consistency

---

## T3. Save Workflow

Implement the save lifecycle for edited artifacts.

- Edit -> auto-save draft to localStorage (keyed by artifact ID)
- Explicit save button -> `PATCH /api/diagrams/:id` to persist to database
- Show save indicator: unsaved changes dot on the save button
- Restore draft on panel reopen if unsaved changes exist
- Version history is out of scope for this story

---

## T4. Create from Panel

Allow creating new artifacts directly from the panel.

- "New Diagram" and "New Document" buttons accessible from the panel or a toolbar
- Create an empty artifact, open the editor immediately
- Title can be auto-generated (e.g., "Untitled Diagram") or user-provided via inline input
- Save creates the artifact via `POST /api/diagrams`

---

## T5. Verification

- Edit a Mermaid diagram and see the live preview update in real time
- Edit a markdown document and see the preview update
- Save persists changes to the database via the diagrams API
- Create new diagrams and documents from the panel
- Edits persist across browser sessions (draft in localStorage, saved in DB)
