⏺ Here's what I picked up from all 5 projects — patterns and ideas Fennec v3 doesn't have yet:                                                                                                                                                                                                                         
                                                                                                                                                                                                                                                                                                                     
  From agent-orchestrator (your own project)                                                                                                                                                                                                                                                                           
                                                                                                                                                                                                                                                                                                                       
  ┌─────────────────────────────────────┬───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┬───────────────────────────────────────────────────────────────────────────────┐                                                                      
  │               Pattern               │                                                     What It Does                                                      │                                 Fennec Status                                 │                                                                      
  ├─────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────┤                                                                      
  │ PostToolUse hooks for metadata sync │ Agent runs gh pr create → hook auto-captures PR URL into metadata. Instant, no polling                                │ Missing — Fennec polls or relies on manual updates                            │
  ├─────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────┤                                                                    
  │ Two-tier reactions                  │ Auto-fix CI failures first, escalate to human only on repeated failure. Configurable per event type with retry limits │ Partial — RemediationEngine exists but no escalation tiers                    │                                                                    
  ├─────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────┤                                                                    
  │ Activity detection from JSONL       │ Parse Claude Code's JSONL log tail to detect: thinking, ready, stuck, permission-prompt, exited                       │ Missing — Fennec spawns agents but can't detect their activity state          │                                                                      
  ├─────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────┤                                                                      
  │ Convention-driven paths             │ Zero config — session dirs, worktree paths, tmux names all auto-derived from hash(configDir)                          │ Missing — Fennec requires explicit config                                     │                                                                      
  ├─────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────┤                                                                      
  │ Flat-file metadata                  │ Key=value files with atomic writes. No DB needed for session state. Survives crashes                                  │ Not applicable (Fennec uses Postgres) but the crash-recovery idea is valuable │                                                                      
  └─────────────────────────────────────┴───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┴───────────────────────────────────────────────────────────────────────────────┘                                                                      
                                                                                                                                                                                                                                                                                                                       
  From terragon-labs (cloud agent platform)                                                                                                                                                                                                                                                                            

  ┌────────────────────────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────────────────┬──────────────────────────────────────────────────────────────────────────┐
  │              Pattern               │                                               What It Does                                               │                              Fennec Status                               │
  ├────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Daemon-in-sandbox                  │ Node.js daemon runs inside each sandbox, bidirectional Unix socket communication with backend            │ Missing — Fennec agents are fire-and-forget child processes              │
  ├────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Fast resume mode                   │ Skip redundant setup when resuming a paused sandbox (5-10x faster)                                       │ Missing                                                                  │
  ├────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Unified agent output normalization │ All 5 agents (Claude, Gemini, Codex, Amp, OpenCode) normalize to a single ClaudeMessage type             │ Missing — Fennec only supports Claude Code                               │
  ├────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Cron-based agent scheduling        │ Automations with cron triggers: "Every weekday 9AM, review open issues"                                  │ Missing — Fennec's Scheduler exists but no user-facing automation config │
  ├────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Message buffering with flush       │ Daemon batches agent messages (1000ms window), deduplicates, sends as single HTTP POST                   │ Missing — could reduce event bus noise                                   │
  ├────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Executor profiles                  │ Named configs (model + MCP tools + permissions). Users switch between "Claude+security" vs "Gemini+fast" │ Missing                                                                  │
  └────────────────────────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────────────────┘

  From vibe-kanban (Rust+React task board)

  ┌───────────────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────────────┬──────────────────────────────────────────────────────────────────────────┐
  │          Pattern          │                                             What It Does                                             │                              Fennec Status                               │
  ├───────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Drag-drop kanban board    │ @hello-pangea/dnd with float-based sort_order for reordering without DB gaps                         │ Missing — Fennec web has list views only                                 │
  ├───────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Issue vs Task separation  │ Issue = the work to do (long-lived). Task = an execution attempt (multiple per issue, retry history) │ Missing — Fennec conflates these                                         │
  ├───────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Diff viewer in browser    │ @git-diff-view/react for reviewing agent changes before merge                                        │ Missing — no PR review in Fennec UI                                      │
  ├───────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ xterm.js terminal         │ Live agent output streaming in browser via embedded terminal                                         │ Missing — no live agent logs in web UI                                   │
  ├───────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Approval workflow         │ Agent executes → generates diff → human reviews in browser → approve/reject → merge                  │ Missing                                                                  │
  ├───────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────┤
  │ Rust↔TS type sync (ts-rs) │ Auto-generate TypeScript types from Rust structs                                                     │ Not applicable (all TS) but the principle of schema-driven types is good │
  └───────────────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────────────────┘

  From zeroshot (multi-agent validation)

  ┌──────────────────────────────────────┬────────────────────────────────────────────────────────────────────────────────────────────────────────┬────────────────────────────────────────────┐
  │               Pattern                │                                              What It Does                                              │               Fennec Status                │
  ├──────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────────┤
  │ Blind validation                     │ Independent validators review code WITHOUT seeing implementation context. Prevents approval bias       │ Missing — Fennec has no validation agents  │
  ├──────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────────┤
  │ Conductor classification (2D)        │ Auto-classify tasks on complexity × type. TRIVIAL→1 agent, CRITICAL→7 agents with 5 validators         │ Missing — all tasks treated equally        │
  ├──────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────────┤
  │ Message bus + SQLite ledger          │ Every agent action = immutable message. Enables crash recovery, auditability, multi-agent coordination │ Missing — Fennec uses EventBus (in-memory) │
  ├──────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────────┤
  │ Logic engine triggers (sandboxed VM) │ Agents wake on triggers evaluated in isolated V8. No polling, hook-driven                              │ Missing — Fennec uses polling/events       │
  ├──────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────────┤
  │ Context strategies (token-budgeted)  │ Agents declare what message types they need, system selects intelligently with token budget            │ Missing — Fennec dumps full context        │
  ├──────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────────┤
  │ State snapshots for resume           │ Compressed representation of progress (what passed, what failed, why). Injected into retry prompts     │ Missing — retries get raw error only       │
  ├──────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────────┤
  │ Dynamic agent spawning               │ Conductor publishes CLUSTER_OPERATIONS message that spawns/removes agents mid-execution                │ Missing — Fennec has fixed agent topology  │
  ├──────────────────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────────┤
  │ Human guidance mailbox               │ Humans can inject guidance mid-execution via SQLite mailbox. Agent picks it up on next trigger         │ Missing                                    │
  └──────────────────────────────────────┴────────────────────────────────────────────────────────────────────────────────────────────────────────┴────────────────────────────────────────────┘

  From chorus (AI-DLC platform you're replacing)

  ┌──────────────────────────┬────────────────────────────────────────────────────────────────────────────────────────────────────────┬──────────────────────────────────────────┐
  │         Pattern          │                                              What It Does                                              │              Fennec Status               │
  ├──────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────┤
  │ Notification inbox       │ In-app notifications with read/unread, 10+ types, per-agent preferences, SSE push                      │ Missing — only desktop push              │
  ├──────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────┤
  │ @Mention system          │ Tiptap rich editor with @ autocomplete, mention parsing, permission-scoped search                      │ Missing                                  │
  ├──────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────┤
  │ Comments (polymorphic)   │ Comment on ideas/proposals/tasks/documents. Full thread UI with mentions                               │ Missing                                  │
  ├──────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────┤
  │ Session observability    │ Agent sessions with heartbeat, checkin/checkout from tasks, auto-expiry on 1h inactivity               │ Missing                                  │
  ├──────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────┤
  │ Project groups           │ Single-level grouping with aggregated dashboard stats                                                  │ Missing                                  │
  ├──────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────┤
  │ Proposal materialization │ Proposals contain task/document drafts as JSON. On approval, atomically materialize into real entities │ Partial — Fennec proposals are simpler   │
  ├──────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────┤
  │ Elaboration validation   │ Answer validation (contradiction, ambiguity, incomplete detection). Gating on proposal submission      │ Missing — Fennec has basic Q&A only      │
  ├──────────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────┤
  │ EventBus + Redis pub/sub │ Dual-layer: local EventEmitter + Redis for cross-instance propagation                                  │ Missing — Fennec is single-instance only │
  └──────────────────────────┴────────────────────────────────────────────────────────────────────────────────────────────────────────┴──────────────────────────────────────────┘

  ---
  Top 10 ideas worth stealing (prioritized by impact)

  1. Blind validation pattern (zeroshot) — independent reviewers catch bugs that implementers miss
  2. Conductor task classification (zeroshot) — auto-route tasks to right agent topology based on complexity
  3. Activity detection from JSONL (agent-orchestrator) — know if agent is thinking/stuck/waiting/done
  4. Kanban board with drag-drop (vibe-kanban) — visual task management for the web UI
  5. Notification inbox (chorus) — in-app notifications with preferences, not just desktop push
  6. PostToolUse hooks (agent-orchestrator) — auto-capture PR URLs and metadata from agent actions
  7. Context strategies with token budgets (zeroshot) — smarter context selection prevents degradation
  8. State snapshots for retries (zeroshot) — compressed progress summaries make retries much more effective
  9. Live terminal in browser (vibe-kanban) — watch agent execution in real-time via xterm.js
  10. Cron-based automations (terragon) — scheduled agent tasks without manual triggering

  Want me to plan and implement any of these?