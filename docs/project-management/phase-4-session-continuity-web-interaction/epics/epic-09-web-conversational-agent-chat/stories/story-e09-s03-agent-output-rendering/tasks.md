# E09-S03: Tasks

## T1: Create message bubble components

- [x] Create `apps/web/src/components/thread/message-bubble.tsx`
- [x] User messages: right-aligned, Fennec Orange accent background
- [x] Assistant messages: left-aligned, muted background
- [x] System messages: centered, subtle styling, smaller text
- [x] Include timestamp and role indicator
- [x] Support markdown rendering in message content

## T2: Create tool call component

- [x] Create `apps/web/src/components/thread/tool-call.tsx`
- [x] Show tool name as header (e.g., "read_file", "bash")
- [x] Collapsible section for tool input (JSON formatted, syntax highlighted)
- [x] Collapsible section for tool output (formatted based on content type)
- [x] Show execution duration if available
- [x] Visual indicator for tool status (running, success, error)

## T3: Create streaming text component with cursor animation

- [x] Create `apps/web/src/components/thread/streaming-text.tsx`
- [x] Accept text content that updates incrementally
- [x] Show blinking cursor at end of text while streaming
- [x] Remove cursor when streaming completes
- [x] Handle text arriving in chunks (character-by-character or word-by-word)
- [x] Smooth rendering without flicker

## T4: Handle code blocks with syntax highlighting

- [x] Create `apps/web/src/components/thread/code-block.tsx`
- [x] Detect fenced code blocks (``` language) in message content
- [x] Apply syntax highlighting using a lightweight library (e.g., Prism, Shiki)
- [x] Show language label in code block header
- [x] Add copy-to-clipboard button
- [x] Support common languages: TypeScript, JavaScript, Python, Bash, JSON, YAML, SQL

## T5: Handle inline images and file references

- [x] Create `apps/web/src/components/thread/inline-image.tsx`
- [x] Detect image URLs and file references in message content
- [x] Render images inline with lightbox on click
- [x] Render file references as clickable links (with file icon)
- [x] Handle missing/broken images gracefully (show placeholder)
