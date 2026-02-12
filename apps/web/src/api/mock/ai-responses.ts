// ─── Mock AI Response Generator ─────────────────────────────────────────────
// Generates realistic-looking AI responses based on thread type and user input.
// Each thread type has multiple response templates to avoid repetition.

import type { ThreadType } from "@/api/mock/data";

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── Planning Responses ─────────────────────────────────────────────────────

const PLANNING_RESPONSES = [
  (_input: string) => `Looking at this, here's how I'd break it down:

**Phase 1 — Foundation**
- Set up the base structure and data models
- Define the API contract and validation rules
- Write initial integration tests

**Phase 2 — Core Implementation**
- Build the primary business logic
- Wire up the data layer with error handling
- Add retry logic for external service calls

**Phase 3 — Polish & Ship**
- Add monitoring and logging
- Performance optimization pass
- Final QA and documentation

The biggest risk here is the integration with external services — I'd recommend mocking those early so development isn't blocked.

Want me to create tasks for each phase?`,

  (
    input: string,
  ) => `I've reviewed the requirements around "${input.slice(0, 50)}..." and here's my recommended approach:

**Architecture:**
- Use a service layer to abstract the data access
- Event-driven updates via WebSocket for real-time sync
- Optimistic UI updates with rollback on failure

**Dependencies:**
1. Database schema migration (must go first)
2. API endpoints (can parallelize with frontend)
3. Frontend components (blocked on API contract)

**Estimated Complexity:** Medium-high. The core logic is straightforward but the edge cases around concurrent updates need careful handling.

**Open Questions:**
- Should we support offline mode from day one?
- What's the cache invalidation strategy?

I can draft the task breakdown if you'd like to proceed.`,

  (input: string) => `Here's a structured plan based on what you've described:

**Goal:** ${input.slice(0, 60).trim()}...

**Work Breakdown:**
1. **Data Layer** — Define schemas, migrations, and seed data
2. **API Surface** — REST endpoints with validation and auth middleware
3. **Frontend** — Components, state management, and routing
4. **Testing** — Unit tests for business logic, E2E for critical paths
5. **Deployment** — CI pipeline updates and environment config

**Timeline Suggestion:**
- Week 1: Data layer + API surface
- Week 2: Frontend implementation
- Week 3: Testing + deployment prep

**Risks:**
- Third-party API rate limits could slow integration testing
- Schema changes mid-sprint would require migration coordination

Should I create a sprint with these tasks?`,
];

// ─── Debug Responses ────────────────────────────────────────────────────────

const DEBUG_RESPONSES = [
  (_input: string) => `I've analyzed the issue. Here's what I found:

**Symptoms:** The behavior you're describing points to a state synchronization problem.

**Root Cause Analysis:**
1. The component re-renders before the async operation completes
2. Stale closure captures the previous state value
3. The cleanup function doesn't cancel the in-flight request

**Suggested Fix:**
\`\`\`typescript
// Use an abort controller to cancel stale requests
const controller = new AbortController();
const response = await fetch(url, { signal: controller.signal });

// Cleanup on unmount or dependency change
return () => controller.abort();
\`\`\`

**Verification Steps:**
- Check the Network tab for duplicate requests
- Add a console.log in the effect cleanup to confirm it fires
- Test with React StrictMode enabled (double-invocation catches these)

Want me to create a task to implement this fix?`,

  (_input: string) => `Interesting. Let me trace through the execution path:

**What's happening:**
1. The initial render triggers the data fetch correctly
2. On the second render, the dependency array comparison fails because the object reference changed
3. This causes an infinite re-render loop that crashes the tab

**Evidence:**
- Memory usage spikes in the Performance tab
- Console shows repeated "fetching..." logs
- The component unmounts/remounts rapidly

**Fix Options:**
- **Option A:** Memoize the dependency object with \`useMemo\`
- **Option B:** Use primitive values in the dependency array instead of the object
- **Option C:** Move the fetch logic to a custom hook with proper caching

I'd recommend **Option B** as the simplest fix. Option C is better long-term if you expect more components to need the same data.

Should I implement the fix?`,

  (
    _input: string,
  ) => `After investigating, this looks like a race condition in the event handler.

**Timeline of what happens:**
1. User triggers action A (e.g., button click)
2. Async handler starts processing
3. User triggers action B before A completes
4. Both handlers write to the same state — last write wins, but the UI shows intermediate garbage

**The Fix:**
Use a mutex or debounce the handler:
\`\`\`typescript
const pendingRef = useRef(false);

async function handleAction() {
  if (pendingRef.current) return;
  pendingRef.current = true;
  try {
    await processAction();
  } finally {
    pendingRef.current = false;
  }
}
\`\`\`

This is a common pattern when user interactions can outpace async operations. The alternative is to use an optimistic UI pattern where you immediately update the UI and reconcile when the server responds.`,
];

// ─── Brainstorm Responses ───────────────────────────────────────────────────

const BRAINSTORM_RESPONSES = [
  (_input: string) => `Great starting point. Let me build on that idea:

**Concept 1: Progressive Disclosure**
Start with the simplest version and reveal complexity as users need it. New users see 3 buttons; power users can unlock the full control panel. This avoids the "cockpit problem" where too many options paralyze new users.

**Concept 2: Smart Defaults**
Instead of asking users to configure everything upfront, infer sensible defaults from their usage patterns. For example, if they always set priority to "high," make that the default for their workspace.

**Concept 3: Contextual AI Suggestions**
Show inline suggestions based on what the user is doing right now. Writing a task description? Suggest acceptance criteria. Creating a sprint? Suggest which tasks to include based on priority and dependencies.

**Wild Card: Ambient Mode**
What if the system could run tasks autonomously in the background and just surface results? The user sets goals, not individual steps. This is where agent-based workflows really shine.

Which direction resonates most with you?`,

  (_input: string) => `Here are some angles to explore:

**From the user's perspective:**
- What's the single action they do most? Make it zero-friction.
- Where do they currently copy-paste between tools? That's an integration opportunity.
- What questions do they ask repeatedly? Build those answers into the UI.

**From a technical perspective:**
- Could we use event streaming to make the UI feel alive?
- What if we pre-computed common views so pages load instantly?
- How about a plugin system so power users can extend workflows?

**Contrarian take:**
What if we deliberately *don't* build this as a feature and instead improve the existing flow? Sometimes the best feature is removing friction from what already exists rather than adding something new.

**My top recommendation:** Start with the "zero-friction core action" approach. Identify the one thing users do 20x a day and make it ridiculously fast.`,

  (
    _input: string,
  ) => `Interesting problem space. Here are three different framings:

**Framing 1: The Dashboard Approach**
Build a single view that aggregates everything the user cares about. Think Bloomberg Terminal — dense, information-rich, everything visible at a glance. No clicking around to find things.

**Framing 2: The Conversation Approach**
Instead of a traditional CRUD interface, what if the user just describes what they want in natural language? "Show me all critical bugs from this week" or "Create a sprint with the top 5 priority tasks."

**Framing 3: The Automation-First Approach**
Don't build a UI for this at all. Instead, set up rules that trigger automatically: "When a task fails 3 times, escalate to a human." The interface is just for reviewing what the automation did.

Each framing leads to very different technical decisions. Framing 1 is the safest bet but most work. Framing 2 is the most innovative but needs good AI. Framing 3 is the least work but requires trust in the automation.

What's your instinct?`,
];

// ─── Meeting Notes Responses ────────────────────────────────────────────────

const MEETING_NOTES_RESPONSES = [
  (
    _input: string,
  ) => `I've processed the meeting notes. Here's what I extracted:

**Key Decisions:**
- Agreed to prioritize the current sprint items before taking on new work
- Will revisit the architecture discussion next week with a concrete proposal
- Budget approved for the proposed infrastructure changes

**Action Items:**
1. Review and update the task backlog by end of week
2. Schedule a follow-up meeting with stakeholders for sign-off
3. Draft a technical specification for the new feature
4. Set up monitoring dashboards for the deployed services

**Blockers Identified:**
- External API dependency has no sandbox environment for testing
- Need access credentials for the staging database

**Follow-up Required:**
- Confirm timeline with the client by Thursday
- Share the meeting summary with the broader team

Should I create tasks for these action items?`,

  (_input: string) => `Here's my summary of the discussion:

**Topics Covered:**
1. Sprint progress review — on track for 4/5 deliverables
2. Technical debt discussion — agreed to allocate 20% of next sprint
3. New feature request from the client — needs scoping

**Decisions Made:**
- Ship the current feature set without the optional enhancements
- Move the performance optimization to a dedicated sprint
- Use the existing auth system rather than building a custom one

**Open Items:**
- Who owns the data migration? Needs to be assigned.
- Testing strategy for the edge cases discussed — need a proposal.
- Client wants a demo next Friday — need to confirm scope.

**Sentiment:**
Team is feeling good about progress but concerned about the upcoming deadline. The key risk is the external dependency that's been slow to respond.

I can create tasks for the open items if you'd like.`,

  (_input: string) => `Meeting notes processed. Here's the structured output:

**Attendees Context:** Based on the discussion, this appears to be a planning/sync meeting.

**Requirements Extracted:**
- The existing implementation needs to handle 10x the current load
- Mobile support is now a hard requirement, not a nice-to-have
- Accessibility compliance (WCAG 2.1 AA) must be included in the next release

**Priority Changes:**
- Bump the performance work from medium to high priority
- The mobile responsive issues are now critical
- Deprioritize the admin panel redesign until next quarter

**Risks Discussed:**
- The current database won't scale beyond 100k concurrent users
- Third-party vendor contract expires in 6 weeks — need contingency
- Two team members are on vacation next sprint

Want me to update the task priorities based on this discussion?`,
];

// ─── Freeform Responses ─────────────────────────────────────────────────────

const FREEFORM_RESPONSES = [
  (_input: string) => `Good question. Here's my take:

The key consideration is the trade-off between complexity and maintainability. A simpler solution that's easy to understand and modify will almost always beat a clever one that only the original author can debug.

**For your specific case:**
- Start with the straightforward implementation
- Measure actual performance before optimizing
- Add abstractions only when you have 3+ concrete use cases (the Rule of Three)

The most common mistake I see is premature optimization — solving performance problems that don't exist yet while introducing maintenance burden that definitely does.

**Practical next step:** Build the minimal version, deploy it, and instrument it with metrics. The data will tell you where to invest further.

Does that help, or do you want me to dig into a specific aspect?`,

  (_input: string) => `That's a solid approach. A few things to consider:

**What works well about this:**
- Clean separation of concerns
- Easy to test each layer independently
- Follows established patterns the team already knows

**Potential improvements:**
- Consider adding a caching layer between the API and the data store — even a simple TTL cache can cut response times in half
- The error handling could be more granular — distinguish between "not found" and "server error" so the UI can show appropriate messages
- Think about idempotency for the write operations — network retries shouldn't create duplicate records

**One thing I'd watch out for:**
The fan-out pattern you described can create N+1 query problems at scale. If you expect the data volume to grow, batch the downstream calls now rather than refactoring later.

Want me to elaborate on any of these points?`,

  (_input: string) => `Here's how I'd think about this:

**Context matters a lot here.** The right answer depends on:
1. How many users will interact with this feature?
2. How often does the underlying data change?
3. What's the acceptable staleness for the displayed data?

**If it's a high-traffic, low-change scenario:**
Pre-compute and cache aggressively. Serve stale data and update in the background. Users won't notice the 30-second delay but they'll definitely notice a slow page load.

**If it's a low-traffic, high-change scenario:**
Compute on demand. The overhead of maintaining a cache isn't worth it when the data changes every few seconds and only a handful of users are looking at it.

**If it's high-traffic AND high-change:**
Use a streaming approach — push updates to connected clients via WebSocket rather than having them poll. This is more complex to build but gives the best user experience.

Which scenario matches your case?`,
];

// ─── PRD Generation ──────────────────────────────────────────────────────

export function generatePRDResponse(sourceName?: string): string {
  const title = sourceName
    ? `PRD: ${sourceName.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ")}`
    : "Product Requirements Document";

  const prd = {
    type: "prd_draft",
    title,
    projectName: "baarazify-app",
    status: "draft",
    source: sourceName || undefined,
    sections: {
      overview: {
        title: "Overview",
        content:
          "This document outlines the requirements for implementing a comprehensive feature set that addresses the core user needs identified from the provided requirements. The goal is to deliver a production-ready solution within a 2-week sprint cycle, prioritizing high-impact items that directly improve user productivity.",
      },
      userStories: {
        title: "User Stories",
        items: [
          "As a user, I want to upload documents and have AI extract actionable requirements so I can skip manual analysis",
          "As a project manager, I want auto-generated sprint plans so I can start execution immediately",
          "As a developer, I want clearly defined acceptance criteria so I can build with confidence",
          "As a team lead, I want real-time progress tracking so I can identify blockers early",
          "As a stakeholder, I want cost visibility per feature so I can make informed prioritization decisions",
        ],
      },
      technicalRequirements: {
        title: "Technical Requirements",
        items: [
          "RESTful API endpoints with JSON request/response format and proper error codes",
          "WebSocket integration for real-time status updates and notifications",
          "Role-based access control (RBAC) with workspace-level permissions",
          "Optimistic UI updates with server reconciliation for responsive UX",
          "Database migrations with zero-downtime deployment support",
          "Rate limiting on public API endpoints (100 req/min per API key)",
          "Comprehensive error handling with user-friendly error messages",
        ],
      },
      acceptanceCriteria: {
        title: "Acceptance Criteria",
        items: [
          "All API endpoints return responses within 200ms p95 latency",
          "UI renders correctly on viewport widths 1024px and above",
          "All user-facing actions have loading states and error handling",
          "Authentication flow completes in under 3 seconds end-to-end",
          "Unit test coverage above 80% for business logic modules",
          "Zero critical or high-severity security vulnerabilities in OWASP scan",
        ],
      },
      timeline: {
        title: "Timeline",
        content:
          "**Week 1:** Foundation — data models, API endpoints, authentication flow, core UI components.\n\n**Week 2:** Integration — real-time updates, error handling, testing, performance optimization, deployment.\n\n**Buffer:** 2 days for QA, bug fixes, and documentation.",
      },
      successMetrics: {
        title: "Success Metrics",
        items: [
          "Reduce project setup time from 2 hours to under 10 minutes",
          "Achieve 90%+ accuracy on requirement extraction from documents",
          "Sprint velocity increase of 30% within first month of adoption",
          "User satisfaction score above 4.2/5.0 in post-launch survey",
          "Zero critical bugs reported in first 2 weeks post-launch",
        ],
      },
    },
    generatedAt: new Date().toISOString(),
  };

  return JSON.stringify(prd);
}

// ─── Sprint Plan Generation ──────────────────────────────────────────────

export function generateSprintPlanResponse(prdTitle?: string): string {
  const now = new Date();
  const startDate = now.toISOString().slice(0, 10);
  const endDate = new Date(now.getTime() + 14 * 86400000)
    .toISOString()
    .slice(0, 10);

  const plan = {
    type: "sprint_plan",
    sprintName: prdTitle
      ? `Sprint: ${prdTitle.replace(/^PRD:\s*/, "")}`
      : "Implementation Sprint",
    goal: "Deliver the core feature set defined in the PRD with production-quality code, tests, and documentation.",
    startDate,
    endDate,
    prdTitle: prdTitle || undefined,
    milestones: [
      {
        name: "Foundation (Days 1-3)",
        tasks: [
          {
            title: "Set up database schema and migrations",
            description:
              "Define data models, create migration files, seed development data",
            priority: "critical" as const,
            complexity: "medium" as const,
            estimatedHours: 6,
            tags: ["backend", "database"],
          },
          {
            title: "Implement authentication and RBAC",
            description:
              "JWT-based auth flow with role-based permissions middleware",
            priority: "critical" as const,
            complexity: "large" as const,
            estimatedHours: 10,
            tags: ["backend", "security"],
          },
          {
            title: "Create core API endpoints",
            description:
              "CRUD endpoints with validation, error handling, and rate limiting",
            priority: "high" as const,
            complexity: "medium" as const,
            estimatedHours: 8,
            tags: ["backend", "api"],
          },
        ],
      },
      {
        name: "Core Features (Days 4-7)",
        tasks: [
          {
            title: "Build main UI components",
            description:
              "Dashboard views, forms, and data tables with responsive layouts",
            priority: "high" as const,
            complexity: "large" as const,
            estimatedHours: 12,
            tags: ["frontend", "ui"],
          },
          {
            title: "Integrate WebSocket real-time updates",
            description:
              "Live status updates, notifications, and event streaming",
            priority: "high" as const,
            complexity: "medium" as const,
            estimatedHours: 8,
            tags: ["frontend", "backend", "websocket"],
          },
          {
            title: "Implement document upload and AI processing",
            description:
              "File upload pipeline with text extraction and AI analysis",
            priority: "medium" as const,
            complexity: "large" as const,
            estimatedHours: 10,
            tags: ["backend", "ai"],
          },
        ],
      },
      {
        name: "Polish & Ship (Days 8-10)",
        tasks: [
          {
            title: "Write unit and integration tests",
            description:
              "Test coverage for business logic, API endpoints, and critical UI flows",
            priority: "high" as const,
            complexity: "medium" as const,
            estimatedHours: 8,
            tags: ["testing"],
          },
          {
            title: "Performance optimization pass",
            description:
              "Optimize queries, add caching, lazy load heavy components",
            priority: "medium" as const,
            complexity: "small" as const,
            estimatedHours: 4,
            tags: ["performance"],
          },
          {
            title: "Documentation and deployment",
            description:
              "API docs, deployment scripts, environment configuration",
            priority: "medium" as const,
            complexity: "small" as const,
            estimatedHours: 4,
            tags: ["devops", "docs"],
          },
        ],
      },
    ],
    totalTasks: 9,
    totalEstimatedHours: 70,
  };

  return JSON.stringify(plan);
}

// ─── Main Generator ─────────────────────────────────────────────────────────

const RESPONSE_MAP: Record<ThreadType, ((input: string) => string)[]> = {
  planning: PLANNING_RESPONSES,
  debug: DEBUG_RESPONSES,
  brainstorm: BRAINSTORM_RESPONSES,
  meeting_notes: MEETING_NOTES_RESPONSES,
  freeform: FREEFORM_RESPONSES,
};

export function generateMockAIResponse(
  threadType: ThreadType,
  userMessage: string,
): string {
  const templates = RESPONSE_MAP[threadType];
  return pick(templates)(userMessage);
}
