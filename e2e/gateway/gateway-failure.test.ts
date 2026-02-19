import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  startGateway,
  sendExecute,
  makeExecRequest,
  getHealth,
  type GatewayTestContext,
} from "./helpers/harness";

describe("Gateway Integration: Failure Injection (crash scenario)", () => {
  let ctx: GatewayTestContext;

  beforeAll(async () => {
    ctx = await startGateway({ scenario: "crash" });
  });

  afterAll(async () => {
    await ctx.teardown();
  });

  it("delivers error event when agent process crashes (exit code 1)", async () => {
    const request = makeExecRequest();
    const res = await sendExecute(ctx.app, request);
    expect(res.status).toBe(200);

    // The crash scenario emits 2 events then exits with code 1.
    // Gateway delivers: turn_started + text_delta + tool_use + error (from exit code 1)
    // We need at least the error event
    const events = await ctx.waitForEvents(
      ctx.capturedEvents.length + 4,
      15_000,
    );

    // Find the error event for this request
    const errorEvent = events.find((e) => {
      const msgs = e.body.messages as Array<Record<string, unknown>>;
      return (
        msgs?.[0]?.type === "error" &&
        msgs?.[0]?.requestId === request.requestId
      );
    });
    expect(errorEvent).toBeDefined();

    const errorMsg = (
      errorEvent!.body.messages as Array<Record<string, unknown>>
    )[0];
    expect(errorMsg?.errorCode).toBe("AGENT_SPAWN_FAILED");
    expect(errorMsg?.errorMessage).toContain("exited with code 1");
  });

  it("does not leave running sessions after crash", async () => {
    const request = makeExecRequest();
    const res = await sendExecute(ctx.app, request);
    expect(res.status).toBe(200);

    // Wait for crash to be processed
    await ctx.waitForEvents(ctx.capturedEvents.length + 3, 15_000);

    // Small delay for cleanup
    await new Promise((r) => setTimeout(r, 200));

    // Health check should show no active (running) sessions
    const health = await getHealth(ctx.app);
    expect(health.activeSessions).toBe(0);
  });
});
