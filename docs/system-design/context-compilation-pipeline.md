# Context Compilation Pipeline

> Phase 12 / E42 — Context Compilation Pipeline
> How agent context is assembled, ranked, compressed, formatted, and budget-capped before each agent turn.
> Status: **Partially Implemented** (SPR-22)
> The worker process (`apps/worker/src/jobs/context-compiler.ts`) handles context compilation
> via pg NOTIFY dispatch. The full 5-stage pipeline with ranking and compression is planned;
> currently uses the v2 `compileContext()` approach within the worker process.

---

## Overview and Motivation

Every agent turn begins with a system prompt that tells the agent who it is, what it knows, and what it's supposed to do. In v2, this is assembled by a single `compileContext()` function that naively concatenates sections in priority order until the token budget runs out.

This approach has several problems:

- **No relevance ranking** — all knowledge documents are treated equally regardless of relevance to the current task
- **No compression** — low-priority content is simply dropped rather than summarized
- **No caching** — the full pipeline re-runs every turn, even when context hasn't changed
- **No observability** — there's no way to know why an agent received (or didn't receive) certain context
- **Hard-coded budget** — 8000 token budget doesn't account for model context window size or task complexity

The Context Compilation Pipeline (Phase 12 / E42) is a standalone `@fennec/context` package that replaces `compileContext()` with a 5-stage pipeline: **Gather → Rank → Compress → Format → Budget**.

---

## 5-Stage Pipeline

```
ExecutionRequest
    │
    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Stage 1: GATHER                                                         │
│  Collect raw context items from all sources:                             │
│  - Conversation history (thread messages)                                │
│  - Task details (title, description, acceptance criteria)                │
│  - Workspace settings (persona, skills, knowledge docs)                  │
│  - Project context (name, description, repositories)                     │
│  - Sprint context (active sprint, goal)                                  │
│  - Codebase snippets (from semantic search, optional)                    │
│  - MCP tool manifests                                                    │
│  Output: GatheredContext (raw, unranked items)                           │
└─────────────────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Stage 2: RANK                                                           │
│  Score each context item by relevance to the current turn:              │
│  - Recency score (recent messages > old messages)                        │
│  - Semantic similarity to user prompt (TF-IDF or embedding-based)       │
│  - Priority weight (task AC > project context > workspace knowledge)     │
│  - User preference signals (explicitly requested context)                │
│  Output: RankedContext (items with scores, sorted desc)                  │
└─────────────────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Stage 3: COMPRESS                                                       │
│  Reduce token count while preserving information density:               │
│  - Summarize low-scoring conversation history (keep full recent N turns) │
│  - Truncate knowledge documents to relevant excerpts                     │
│  - Condense project/sprint context to key fields only                   │
│  - Remove duplicate information across sources                          │
│  Output: CompressedContext (items with reduced token estimates)          │
└─────────────────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Stage 4: FORMAT                                                         │
│  Assemble into the final system prompt structure:                        │
│  - Apply section templates (identity, task, context, instructions)       │
│  - Inject XML tags or markdown headers per agent requirements            │
│  - Interleave conversation history in correct message roles              │
│  - Write MCP config and tool manifests                                   │
│  Output: FormattedContext (structured prompt ready for token check)      │
└─────────────────────────────────────────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Stage 5: BUDGET                                                         │
│  Enforce token limits and produce the final context object:             │
│  - Count tokens (tiktoken or model-specific tokenizer)                   │
│  - If over budget: iteratively drop lowest-scoring items and reformat    │
│  - Record what was included vs excluded (for observability)              │
│  - Validate minimum required context is present (error if not)           │
│  Output: CompiledContext (final system prompt + metadata)                │
└─────────────────────────────────────────────────────────────────────────┘
    │
    ▼
ExecutionRequest.systemPrompt + ExecutionRequest.contextMetadata
```

---

## Stage Interfaces and Contracts

### Stage 1: Gather

```typescript
interface GatherStage {
  gather(request: GatherRequest): Promise<GatheredContext>;
}

interface GatherRequest {
  conversationId: string;
  executionContextId: string;
  turnId?: string;
  taskId?: string;
  workspaceId: string;
  projectId?: string;
  prompt: string; // User message (for relevance hinting)
  agentConfig: AgentConfig;
  config: PipelineConfig;
}

interface GatheredContext {
  items: ContextItem[];
  gatherDurationMs: number;
  sources: Record<ContextSource, number>; // Count of items per source
}

type ContextSource =
  | "conversation_history"
  | "task_details"
  | "workspace_identity"
  | "persona"
  | "skills"
  | "knowledge_docs"
  | "project_context"
  | "sprint_context"
  | "codebase_snippets"
  | "mcp_tools";

interface ContextItem {
  id: string; // Stable identifier for deduplication
  source: ContextSource;
  content: string; // Raw text
  tokenEstimate: number; // Rough estimate before compression
  metadata: Record<string, unknown>;
}
```

### Stage 2: Rank

```typescript
interface RankStage {
  rank(context: GatheredContext, prompt: string): Promise<RankedContext>;
}

interface RankedContext extends GatheredContext {
  items: RankedContextItem[]; // Overrides with scored, sorted items
  rankDurationMs: number;
}

interface RankedContextItem extends ContextItem {
  score: number; // 0.0 – 1.0 (higher = more relevant)
  scoreBreakdown: {
    recency: number;
    semantic: number;
    priority: number;
    userPreference: number;
  };
}
```

**Scoring algorithm:**

```
score = (recency * w_recency) + (semantic * w_semantic) + (priority * w_priority)

Defaults:
  w_recency   = 0.3
  w_semantic  = 0.4
  w_priority  = 0.3

recency  = exp(-age_in_hours / 24)    // Exponential decay over 24 hours
semantic = tfidf_similarity(item, prompt)  // TF-IDF cosine similarity
priority = SOURCE_PRIORITY[item.source]   // Static priority table
```

**Source priority table (built-in defaults):**

| Source                 | Priority |
| ---------------------- | -------- |
| `task_details`         | 1.0      |
| `workspace_identity`   | 0.9      |
| `persona`              | 0.8      |
| `skills`               | 0.7      |
| `conversation_history` | 0.6      |
| `project_context`      | 0.5      |
| `sprint_context`       | 0.5      |
| `knowledge_docs`       | 0.4      |
| `codebase_snippets`    | 0.4      |
| `mcp_tools`            | 0.3      |

### Stage 3: Compress

```typescript
interface CompressStage {
  compress(
    context: RankedContext,
    budget: TokenBudget,
  ): Promise<CompressedContext>;
}

interface CompressedContext extends RankedContext {
  items: CompressedContextItem[];
  compressDurationMs: number;
  compressionRatio: number; // Output tokens / input tokens
}

interface CompressedContextItem extends RankedContextItem {
  compressedContent: string; // After summarization/truncation
  compressedTokenEstimate: number;
  compressionStrategy: "none" | "truncate" | "summarize" | "excerpt";
}
```

**Compression strategies by source:**

| Source                 | Strategy if over budget                      |
| ---------------------- | -------------------------------------------- |
| `conversation_history` | Keep last N turns full, summarize older      |
| `knowledge_docs`       | Excerpt most relevant paragraphs             |
| `codebase_snippets`    | Truncate to function signatures + docstrings |
| `skills`               | Truncate to key instructions                 |
| `project_context`      | Condense to name + description               |
| `persona`              | Keep full (usually small)                    |
| `task_details`         | Never compress (always full)                 |

### Stage 4: Format

```typescript
interface FormatStage {
  format(
    context: CompressedContext,
    agentConfig: AgentConfig,
  ): Promise<FormattedContext>;
}

interface FormattedContext {
  systemPrompt: string; // Assembled system prompt text
  conversationHistory: ConversationMessage[]; // Separate message array for agents that want it split
  mcpConfigPath?: string; // Path to written MCP config file
  includedItems: string[]; // Item IDs that made it in
  excludedItems: string[]; // Item IDs that were dropped
  formatDurationMs: number;
}
```

**Format template (example):**

```
<identity>
{workspace_identity}
</identity>

<persona>
{persona}
</persona>

<skills>
{skills}
</skills>

<project>
{project_context}
</project>

<task>
{task_details}
</task>

<context>
{knowledge_docs}
{codebase_snippets}
</context>

<sprint>
{sprint_context}
</sprint>
```

Format templates are configurable per agent type. Claude uses XML tags; OpenAI Agents prefers structured JSON.

### Stage 5: Budget

```typescript
interface BudgetStage {
  enforce(
    formatted: FormattedContext,
    budget: TokenBudget,
  ): Promise<CompiledContext>;
}

interface CompiledContext {
  systemPrompt: string; // Final system prompt (within budget)
  tokenCount: number; // Actual token count
  budget: TokenBudget;
  utilizationPercent: number; // tokenCount / budget.maxInputTokens * 100
  includedItems: string[];
  excludedItems: string[]; // Items dropped to fit budget
  warnings: string[]; // e.g. "Required item truncated to fit budget"
  pipelineDurationMs: number; // Total pipeline time
  stageMetrics: StageMetrics; // Per-stage timing
}
```

**Budget enforcement algorithm:**

```
1. Count tokens in formatted.systemPrompt
2. If within budget: return as-is
3. If over budget:
   a. Sort excluded candidates by score (lowest first)
   b. Remove lowest-score item that has compressionStrategy != "none"
   c. Reformat without that item
   d. Recount tokens
   e. Repeat until within budget or no more candidates
4. If still over budget and required items were dropped: emit warning
5. Return CompiledContext
```

---

## Configuration Model

Pipeline behavior is configurable at three levels (most specific wins):

```typescript
interface PipelineConfig {
  // Token budgets
  budgets: TokenBudgetConfig;

  // Stage weights and thresholds
  ranking: RankingConfig;

  // Compression thresholds
  compression: CompressionConfig;

  // Format templates
  format: FormatConfig;

  // Caching
  cache: CacheConfig;
}

interface TokenBudgetConfig {
  // Absolute limits
  maxInputTokens: number; // Default: 80000 (Claude Sonnet context - output reserve)
  outputTokenReserve: number; // Default: 16000 (reserved for agent output)

  // Section allocations (percentages of remaining budget after required sections)
  sectionAllocations: {
    identity: number; // Default: 0.10 (always included)
    persona: number; // Default: 0.10
    skills: number; // Default: 0.20
    knowledge: number; // Default: 0.15
    conversationHistory: number; // Default: 0.25
    taskContext: number; // Default: 0.15
    codebaseSnippets: number; // Default: 0.05
  };
}
```

**Per-project overrides (stored in project settings):**

```typescript
interface ProjectPipelineOverrides {
  budgets?: Partial<TokenBudgetConfig>;
  ranking?: Partial<RankingConfig>;
  compression?: Partial<CompressionConfig>;
}
```

**Per-agent overrides (stored in agent config):**

```typescript
interface AgentPipelineOverrides {
  // Override for specific agent type, e.g. Gemini has different context window
  budgets?: Partial<TokenBudgetConfig>;
  format?: Partial<FormatConfig>; // Override format template
}
```

**Resolution order:** Agent override → Project override → Workspace default → Global default

---

## Metrics and Quality Measurement

Each pipeline run produces metrics stored in `event_log`:

```typescript
interface PipelineMetrics {
  // Timing
  totalDurationMs: number;
  stageDurations: {
    gather: number;
    rank: number;
    compress: number;
    format: number;
    budget: number;
  };

  // Throughput
  itemsGathered: number;
  itemsIncluded: number;
  itemsExcluded: number;
  itemsCompressed: number;

  // Quality
  tokenCount: number;
  budgetUtilizationPercent: number;
  compressionRatio: number;
  averageItemScore: number;

  // Cache
  cacheHit: boolean;
  cacheKey?: string;
}
```

These metrics can be aggregated to answer:

- "How often is the context budget fully utilized?"
- "Which sources are most frequently excluded?"
- "How much time is spent in each stage per workspace?"
- "Does higher average item score correlate with better agent output quality?"

---

## Token Budgeting Strategy

The v3 token budget strategy is model-aware:

```typescript
function computeTokenBudget(
  agentConfig: AgentConfig,
  config: PipelineConfig,
): TokenBudget {
  const modelContextWindow =
    MODEL_CONTEXT_WINDOWS[agentConfig.model] ?? 128_000;
  const outputReserve = config.budgets.outputTokenReserve ?? 16_000;
  const safetyMargin = 0.05; // 5% safety headroom

  const maxInputTokens = Math.floor(
    modelContextWindow * (1 - safetyMargin) - outputReserve,
  );

  return {
    maxInputTokens,
    maxOutputTokens: outputReserve,
    hardStop: false, // Graceful truncation preferred over hard errors
  };
}

const MODEL_CONTEXT_WINDOWS: Record<string, number> = {
  "claude-opus-4-6": 200_000,
  "claude-sonnet-4-6": 200_000,
  "claude-haiku-4-5": 200_000,
  "gpt-4o": 128_000,
  "gpt-4o-mini": 128_000,
  "gemini-2.0-flash": 1_000_000,
};
```

---

## Caching

The pipeline implements a two-level cache:

**Level 1: Item cache (per conversation turn)**

- Cached key: `gather:${conversationId}:${turnId}`
- TTL: 5 minutes
- Stores: GatheredContext (raw items before ranking)
- Invalidated when: new message added, knowledge docs updated

**Level 2: Compiled context cache (full pipeline output)**

- Cached key: `compiled:${conversationId}:${contentHash}` where `contentHash = SHA-256(prompt + workspaceConfig)`
- TTL: 2 minutes
- Stores: CompiledContext
- Invalidated when: prompt changes, config changes

Cache backend: Redis (falls back to in-memory Map for local dev).

---

## A/B Testing Hooks

The pipeline supports A/B testing of ranking weights and compression strategies:

```typescript
interface PipelineExperiment {
  experimentId: string;
  allocation: number; // 0.0 – 1.0 (fraction of traffic)
  overrides: Partial<PipelineConfig>;
}

// Experiments are assigned per workspace, sticky for 24 hours
function resolveExperiment(
  workspaceId: string,
  experiments: PipelineExperiment[],
): PipelineConfig {
  const hash = murmurhash3(workspaceId + today());
  const bucket = hash % 100;
  // Find experiment where cumulative allocation covers bucket
}
```

Experiment results are tracked via `pipelineMetrics` in `event_log` with `experimentId` tagged. Results are queryable via the observability dashboard.

---

## Package Structure

New package: `@fennec/context` (SPR-22)

```
packages/context/
├── src/
│   ├── index.ts               — Public API: compilePipeline(), ContextPipeline class
│   ├── pipeline.ts            — Orchestrates the 5 stages
│   ├── stages/
│   │   ├── gather.ts          — GatherStage implementation
│   │   ├── rank.ts            — RankStage implementation
│   │   ├── compress.ts        — CompressStage implementation
│   │   ├── format.ts          — FormatStage implementation
│   │   └── budget.ts          — BudgetStage implementation
│   ├── config.ts              — PipelineConfig types + defaults
│   ├── cache.ts               — Redis + in-memory cache layer
│   ├── tokenizer.ts           — Token counting (tiktoken wrapper)
│   ├── metrics.ts             — PipelineMetrics types + recording
│   └── types.ts               — All shared types
└── src/__tests__/
    ├── pipeline.test.ts
    ├── gather.test.ts
    ├── rank.test.ts
    ├── compress.test.ts
    └── budget.test.ts
```
