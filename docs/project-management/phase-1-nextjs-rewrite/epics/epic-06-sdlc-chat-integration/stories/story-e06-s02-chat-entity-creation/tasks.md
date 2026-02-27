# E06-S02 Tasks — Chat → Entity Creation

## T1. Fennec MCP Tool Access

Ensure the chat agent (via agent-claude-code plugin) has access to Fennec MCP tools. The daemon's MCP server provides: `fennec_create_idea`, `fennec_create_proposal`, `fennec_submit_proposal`, `fennec_create_task`, `fennec_update_task`. Agent's CLAUDE.md should reference these tools.

## T2. Entity Creation Flow

User says "I want to add user authentication" → Agent asks clarifying questions (planning) → User switches to execution → Agent calls `fennec_create_idea` → `fennec_start_elaboration` → processes answers → `fennec_create_proposal` → `fennec_submit_proposal`. All visible in chat as tool calls.

## T3. Entity Notifications

When agent creates an entity, render a special card in chat: "Created idea: {title}" with link to `/projects/[id]/ideas`. Similarly for proposals and tasks. These are rendered from `tool_result` SSE events where tool name matches `fennec_create_*`.

## T4. Inline Confirmation

Before creating major entities (ideas, proposals), agent should show what it plans to create and ask for confirmation. This is handled via the execution mode system prompt (see E06-S01 T3).

## T5. Entity Context

Created entities are linked to the chat thread via metadata. Thread shows breadcrumb of all entities created from this conversation.

## T6. Verification

- In execution mode, agent can create ideas/proposals/tasks through conversation
- Entity cards render in chat with links
- Entities appear in their respective views
- Planning mode blocks creation

## Estimate

10 hours (1.5 days)
