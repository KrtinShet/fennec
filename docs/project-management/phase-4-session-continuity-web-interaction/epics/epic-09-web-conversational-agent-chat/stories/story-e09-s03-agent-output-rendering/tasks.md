# E09-S03: Tasks

## T1: Create message bubble components

- [ ] Create `apps/web/src/components/thread/message-bubble.tsx`
- [ ] User messages: right-aligned, Fennec Orange accent background
- [ ] Assistant messages: left-aligned, muted background
- [ ] System messages: centered, subtle styling, smaller text
- [ ] Include timestamp and role indicator
- [ ] Support markdown rendering in message content

## T2: Create tool call component

- [ ] Create `apps/web/src/components/thread/tool-call.tsx`
- [ ] Show tool name as header (e.g., "read_file", "bash")
- [ ] Collapsible section for tool input (JSON formatted, syntax highlighted)
- [ ] Collapsible section for tool output (formatted based on content type)
- [ ] Show execution duration if available
- [ ] Visual indicator for tool status (running, success, error)

## T3: Create streaming text component with cursor animation

- [ ] Create `apps/web/src/components/thread/streaming-text.tsx`
- [ ] Accept text content that updates incrementally
- [ ] Show blinking cursor at end of text while streaming
- [ ] Remove cursor when streaming completes
- [ ] Handle text arriving in chunks (character-by-character or word-by-word)
- [ ] Smooth rendering without flicker

## T4: Handle code blocks with syntax highlighting

- [ ] Create `apps/web/src/components/thread/code-block.tsx`
- [ ] Detect fenced code blocks (``` language) in message content
- [ ] Apply syntax highlighting using a lightweight library (e.g., Prism, Shiki)
- [ ] Show language label in code block header
- [ ] Add copy-to-clipboard button
- [ ] Support common languages: TypeScript, JavaScript, Python, Bash, JSON, YAML, SQL

## T5: Handle inline images and file references

- [ ] Create `apps/web/src/components/thread/inline-image.tsx`
- [ ] Detect image URLs and file references in message content
- [ ] Render images inline with lightbox on click
- [ ] Render file references as clickable links (with file icon)
- [ ] Handle missing/broken images gracefully (show placeholder)
