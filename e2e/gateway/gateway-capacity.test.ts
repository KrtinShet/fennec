import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  startGateway,
  sendExecute,
  makeExecRequest,
  type GatewayTestContext,
} from "./helpers/harness";

describe("Gateway Integration: Capacity Limits", () => {
  let ctx: GatewayTestContext;
  const MAX_SESSIONS = 2;

  beforeAll(async () => {
    // Use "slow" scenario so sessions stay alive long enough to hit capacity
    ctx = await startGateway({ scenario: "slow", maxSessions: MAX_SESSIONS });
  });

  afterAll(async () => {
    await ctx.teardown();
  });

  it("returns CAPACITY_EXCEEDED when maxSessions+1 concurrent requests are sent", async () => {
    // Send maxSessions requests (these should all be accepted)
    for (let i = 0; i < MAX_SESSIONS; i++) {
      const request = makeExecRequest({
        requestId: `capacity-test-${i}`,
      });
      const res = await sendExecute(ctx.app, request);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe("accepted");
    }

    // The maxSessions+1 request should get 429 CAPACITY_EXCEEDED
    const overflowRequest = makeExecRequest({
      requestId: "capacity-overflow",
    });
    const overflowRes = await sendExecute(ctx.app, overflowRequest);

    expect(overflowRes.status).toBe(429);
    const overflowBody = await overflowRes.json();
    expect(overflowBody.error).toBe("CAPACITY_EXCEEDED");
    expect(overflowBody.retryAfterMs).toBeGreaterThan(0);
  });

  it("accepts new requests after sessions complete", async () => {
    // Wait for the slow sessions from previous test to finish
    // slow scenario takes ~1s (500ms + 500ms delays), plus process exit time
    await new Promise((r) => setTimeout(r, 3000));

    // Now a new request should be accepted since activeSessions only counts "running"
    const request = makeExecRequest({
      requestId: "after-capacity-free",
    });
    const res = await sendExecute(ctx.app, request);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("accepted");
  });
});
