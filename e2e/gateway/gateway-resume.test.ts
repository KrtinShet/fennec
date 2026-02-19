import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  startGateway,
  sendExecute,
  makeExecRequest,
  type GatewayTestContext,
} from "./helpers/harness";

describe("Gateway Integration: Session Resume", () => {
  let ctx: GatewayTestContext;

  beforeAll(async () => {
    ctx = await startGateway({ scenario: "resume" });
  });

  afterAll(async () => {
    await ctx.teardown();
  });

  it("passes --resume sessionId to Claude CLI and receives it back", async () => {
    const sessionId = "session-resume-test-abc123";
    const request = makeExecRequest({
      sessionId,
      resumeSession: true,
    });

    const res = await sendExecute(ctx.app, request);
    expect(res.status).toBe(200);

    // Wait for events: turn_started + text_delta (with session ID echo) + turn_complete
    const events = await ctx.waitForEvents(
      ctx.capturedEvents.length + 3,
      15_000,
    );

    // Find the assistant message that echoes back the session ID
    const resumeEvent = events.find((e) => {
      const msgs = e.body.messages as Array<Record<string, unknown>>;
      return (
        msgs?.[0]?.type === "text_delta" &&
        msgs?.[0]?.requestId === request.requestId &&
        (msgs?.[0]?.content as string)?.includes(sessionId)
      );
    });
    expect(resumeEvent).toBeDefined();

    const msg = (
      resumeEvent!.body.messages as Array<Record<string, unknown>>
    )[0];
    expect(msg?.content).toContain(`Resumed session: ${sessionId}`);
  });

  it("turn_started event includes the session ID", async () => {
    const sessionId = "session-started-check-xyz";
    const request = makeExecRequest({
      sessionId,
      resumeSession: true,
    });

    const res = await sendExecute(ctx.app, request);
    expect(res.status).toBe(200);

    const events = await ctx.waitForEvents(
      ctx.capturedEvents.length + 3,
      15_000,
    );

    // Find the turn_started for this request
    const turnStarted = events.find((e) => {
      const msgs = e.body.messages as Array<Record<string, unknown>>;
      return (
        msgs?.[0]?.type === "turn_started" &&
        msgs?.[0]?.requestId === request.requestId
      );
    });
    expect(turnStarted).toBeDefined();

    const msg = (
      turnStarted!.body.messages as Array<Record<string, unknown>>
    )[0];
    expect(msg?.sessionId).toBe(sessionId);
  });
});
