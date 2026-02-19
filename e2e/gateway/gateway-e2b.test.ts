import { describe, it, expect } from "vitest";

/**
 * E2B integration tests.
 * Only runs when E2B_API_KEY is available (e.g., in CI).
 */
describe.skipIf(!process.env.E2B_API_KEY)(
  "Gateway Integration: E2B Sandbox",
  () => {
    it("dispatches execution to E2B sandbox and receives events", async () => {
      // This test requires a real E2B API key and would:
      // 1. Create an E2B sandbox
      // 2. Deploy the gateway pointing at the E2B sandbox
      // 3. Send an execution request
      // 4. Verify events flow back correctly
      //
      // Placeholder — will be implemented when E2B credentials are available in CI.
      expect(process.env.E2B_API_KEY).toBeDefined();
    });
  },
);
