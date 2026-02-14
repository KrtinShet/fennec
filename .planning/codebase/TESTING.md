# Testing Patterns

**Analysis Date:** 2025-02-14

## Test Framework

**Runner:**

- Vitest v4 and v3 (varies by package)
- Configuration files: `vitest.config.ts` in each package/app
- Globals enabled: `globals: true` (no need to import `describe`, `it`, `expect`)

**Assertion Library:**

- Vitest built-in assertions (matches Jest API)

**Run Commands:**

```bash
pnpm test                      # Run all tests via Turbo
pnpm test:watch                # Watch mode (web app only)
pnpm test:e2e                  # Run Playwright E2E tests
pnpm --filter <pkg> test       # Run tests for single package
pnpm --filter <pkg> test:watch # Watch mode for single package
```

## Test File Organization

**Location:**

- Unit tests co-located with source in `src/__tests__/` directories
- Example: `packages/utils/src/retry.test.ts`, `packages/daemon/src/__tests__/retry.test.ts`
- E2E tests in `e2e/` directory at repo root

**Naming:**

- Unit tests: `*.test.ts` suffix (e.g., `retry.test.ts`, `delivery.test.ts`, `provider.test.ts`)
- E2E tests: `*.spec.ts` suffix (e.g., `auth.spec.ts`, `navigation.spec.ts`, `chat.spec.ts`)

**Structure:**

```
packages/
├── utils/
│   ├── src/
│   │   ├── retry.ts
│   │   └── retry.test.ts          # Co-located test
│   └── vitest.config.ts
├── daemon/
│   ├── src/
│   │   ├── delivery.ts
│   │   └── __tests__/
│   │       └── delivery.test.ts    # Grouped in __tests__
│   └── vitest.config.ts
└── sandbox/
    ├── src/
    │   ├── providers/
    │   └── __tests__/
    │       ├── provider.test.ts
    │       └── mock-provider.test.ts
    └── vitest.config.ts
```

## Test Structure

**Suite Organization:**

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

describe("RetryAsync", () => {
  it("should return value on first successful attempt", async () => {
    // Arrange
    const fn = vi.fn().mockResolvedValue("success");

    // Act
    const result = await retryAsync(fn, { label: "test operation" });

    // Assert
    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("should retry on failure and succeed on subsequent attempt", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("First failure"))
      .mockResolvedValue("success");

    const result = await retryAsync(fn, {
      label: "test operation",
      maxAttempts: 3,
      delayMs: 10,
    });

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  // More test cases...
});
```

**Patterns:**

- `beforeEach` for setup (e.g., creating mock objects, resetting fake timers)
- `afterEach` for cleanup (e.g., resetting timers, unmounting React components)
- Descriptive test names using "should" + behavior
- Arrange-Act-Assert structure (comments not required, structure is clear)

## Mocking

**Framework:** Vitest's built-in `vi` mock utilities

**Patterns:**

```typescript
// Mock function with chained return values
const fn = vi
  .fn()
  .mockResolvedValueOnce(new Error("First failure"))
  .mockResolvedValue("success");

// Mock object with spy
const logger = {
  info: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
  debug: vi.fn(),
} as any;

// Mock implementation
const serverPost = vi.fn().mockImplementation(async () => {
  callCount++;
  if (callCount === 1) {
    throw new Error("Network error");
  }
});

// Spy on built-in
const mathRandomSpy = vi.spyOn(Math, "random").mockReturnValue(0.5);
```

**What to Mock:**

- External dependencies (HTTP clients, file system operations)
- Third-party services (sandbox providers, APIs)
- Time-based functions for deterministic testing (via `vi.useFakeTimers()`)

**What NOT to Mock:**

- Core business logic functions (test them directly)
- Standard library functions unless testing time-dependent behavior
- React hooks from the library (use testing-library instead)

## Fixtures and Factories

**Test Data:**

```typescript
// Factory pattern for creating test objects
function createMockRuntime(
  overrides?: Partial<IDaemonRuntime>,
): IDaemonRuntime {
  return {
    url: "http://localhost:3000",
    unixSocketPath: "/tmp/test.sock",
    normalizedUrl: "http://localhost:3000",
    logger: {
      info: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      debug: vi.fn(),
    } as any,
    teardown: vi.fn(),
    onTeardown: vi.fn(),
    serverPost: vi.fn().mockResolvedValue(undefined),
    listenToUnixSocket: vi.fn(),
    exitProcess: vi.fn(),
    killChildProcessGroup: vi.fn(),
    writeFileSync: vi.fn(),
    readFileSync: vi.fn(),
    appendFileSync: vi.fn(),
    spawnCommandLine: vi.fn(),
    ...overrides, // Allow test-specific overrides
  } as IDaemonRuntime;
}

// Use with custom behavior
const runtime = createMockRuntime({
  serverPost: vi.fn().mockRejectedValue(new Error("Network error")),
});
```

**Location:**

- Factory functions defined at top of test file (before `describe` blocks)
- Shared fixtures in separate `fixtures.ts` or inline in test files

## Coverage

**Requirements:** No coverage enforced (not configured in vitest.config.ts)

**View Coverage:**

```bash
# Add coverage reporting if needed in future:
# vitest run --coverage
# (requires @vitest/coverage-v8 or @vitest/coverage-istanbul)
```

## Test Types

**Unit Tests:**

- Scope: Individual functions and classes
- Location: `src/__tests__/` or co-located with source
- Approach: Mocked dependencies, isolated testing
- Examples: `packages/utils/src/retry.test.ts`, `packages/daemon/src/__tests__/delivery.test.ts`

**Integration Tests:**

- Scope: Multiple components working together
- Location: `apps/api/src/__tests__/` (e.g., `execution-pipeline.test.ts`)
- Approach: Real database connection (or seeded test DB), service-to-route flow
- Setup: `beforeEach` creates test data; `afterEach` cleans up

**E2E Tests:**

- Framework: Playwright v1.58+
- Configuration: `playwright.config.ts`
- Location: `e2e/` directory
- Scope: Full user workflows (login, create, navigate, etc.)
- Setup: Starts dev server automatically (`webServer` config)
- Base URL: `http://localhost:3000`

**Run E2E:**

```bash
pnpm test:e2e              # Run all E2E tests
pnpm test:e2e --headed     # Run in headed mode (see browser)
```

## Common Patterns

**Async Testing:**

```typescript
// Using async/await
it("should return value on first successful attempt", async () => {
  const fn = vi.fn().mockResolvedValue("success");
  const result = await retryAsync(fn, { label: "test operation" });
  expect(result).toBe("success");
});

// Using Promise chain (Vitest auto-detects and waits)
it("handles promises", () => {
  return asyncFunction().then((result) => {
    expect(result).toBe("expected");
  });
});
```

**Error Testing:**

```typescript
// Expecting thrown errors
it("should throw last error after all attempts fail", async () => {
  const error = new Error("Persistent failure");
  const fn = vi.fn().mockRejectedValue(error);

  await expect(
    retryAsync(fn, {
      label: "test operation",
      maxAttempts: 3,
      delayMs: 10,
    }),
  ).rejects.toThrow("Persistent failure");

  expect(fn).toHaveBeenCalledTimes(3);
});

// Testing specific error types
it("recovers buffer on POST failure", async () => {
  const runtime = createMockRuntime({
    serverPost: vi.fn().mockRejectedValue(new Error("Server error")),
  });
  const delivery = new MessageDelivery(runtime, { flushDelayMs: 50 });

  const { entry } = createTestMessage();
  delivery.addMessage(entry);

  await vi.advanceTimersByTimeAsync(50);

  // Message should be put back in buffer on failure
  expect(delivery.bufferSize).toBe(1);
});
```

**Fake Timers:**

```typescript
describe("MessageDelivery", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should debounce messages and flush after delay", async () => {
    const runtime = createMockRuntime();
    const delivery = new MessageDelivery(runtime, { flushDelayMs: 100 });

    const { entry } = createTestMessage();
    delivery.addMessage(entry);
    delivery.addMessage(entry);

    expect(runtime.serverPost).not.toHaveBeenCalled();

    // Advance fake timers
    await vi.advanceTimersByTimeAsync(100);

    expect(runtime.serverPost).toHaveBeenCalledTimes(1);
  });
});
```

**React Component Testing (apps/web):**

```typescript
// Setup from apps/web/src/__tests__/setup.ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();  // Auto-cleanup after each test
});

// Test components with Testing Library
it("renders component", () => {
  const { getByText } = render(<MyComponent />);
  expect(getByText(/expected text/i)).toBeInTheDocument();
});
```

## Environment Configuration

**Vitest Config:**

- `apps/web/vitest.config.ts`: `environment: "jsdom"` for React component tests, includes `setupFiles: ["./src/__tests__/setup.ts"]`
- `apps/api/vitest.config.ts`: `environment: "node"`, `include: ["src/__tests__/**/*.test.ts"]`
- `packages/daemon/vitest.config.ts`: `environment: "node"`, globals enabled
- `packages/sandbox/vitest.config.ts`: `environment: "node"`, globals enabled

**Playwright Config:**

- `webServer` spawns `pnpm dev` before running tests
- `reuseExistingServer: true` allows manual test runs without restarting dev server
- Default `baseURL: "http://localhost:3000"`
- Test timeout: 60 seconds for server startup

---

_Testing analysis: 2025-02-14_
