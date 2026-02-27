# E03-S02 Tasks — Message Rendering

**Estimate:** 8 hours (1 day)

## T1. Markdown Renderer

- Install `react-markdown` + `remark-gfm` + `rehype-raw`
- Create `ChatMessageBubble` component that renders markdown content
- Support: bold, italic, lists, tables, blockquotes, inline code, links
- Reference: sf-builder `chat-message-bubble.tsx`

## T2. Code Block Rendering

- Install `prism-react-renderer` or `highlight.js` for syntax highlighting
- Support common languages: TypeScript, JavaScript, Python, JSON, Bash, SQL, CSS, HTML
- Copy-to-clipboard button on each code block
- Language label in code block header

## T3. Message Styling

- User messages: subtle background, visually distinct from assistant
- Assistant messages: full width, markdown rendered
- System messages: centered, muted styling
- Timestamps: shown on hover or always visible (configurable)

## T4. Mermaid in Messages

- When markdown contains ` ```mermaid ` code blocks, render them as visual diagrams
- Port the existing `MermaidRenderer` component from current app
- Show diagram inline in the message

## T5. Verification

- Messages render with full GFM markdown (headings, bold, italic, lists, tables, links, blockquotes)
- Code blocks have syntax highlighting with language label and copy button
- Mermaid diagram blocks render as visual diagrams inline
- Messages are visually distinct by role
- Long messages scroll properly without breaking layout
