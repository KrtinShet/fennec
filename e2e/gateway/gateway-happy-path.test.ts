import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  startGateway,
  sendExecute,
  makeExecRequest,
  getHealth,
  type GatewayTestContext,
} from "./helpers/harness";

describe("Gateway Integration: Happy Path", () => {
  let ctx: GatewayTestContext;

  beforeAll(async () => {
    ctx = await startGateway({ scenario: "happy_path" });
  });

  afterAll(async () => {
    await ctx.teardown();
  });

  it("GET /health returns ok status", async () => {
    const health = await getHealth(ctx.app);
    expect(health.status).toBe("ok");
    expect(health.activeSessions).toBe(0);
    expect(typeof health.maxSessions).toBe("number");
    expect(typeof health.uptime).toBe("number");
    expect(health.version).toBeDefined();
  });

  it("rejects requests without auth token", async () => {
    const res = await ctx.app.request("/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(makeExecRequest()),
    });

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBe("UNAUTHORIZED");
  });

  it("executes mock Claude CLI and delivers events to callback", async () => {
    const eventsBefore = ctx.capturedEvents.length;
    const request = makeExecRequest();
    const res = await sendExecute(ctx.app, request);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.requestId).toBe(request.requestId);
    expect(body.status).toBe("accepted");

    // Wait for enough events to arrive.
    // The mock emits: assistant, tool_use, result, assistant => 4 stdout events mapped to text_delta/tool_use
    // Plus: turn_started (from spawn) and turn_complete (from exit code 0)
    // Total callback deliveries: at least 6 for this request
    await ctx.waitForEvents(eventsBefore + 6, 15_000);

    // Helper to find events for this specific request
    const findEvent = (
      type: string,
      extra?: (msg: Record<string, unknown>) => boolean,
    ) =>
      ctx.capturedEvents.find((e) => {
        const msgs = e.body.messages as Array<Record<string, unknown>>;
        const msg = msgs?.[0];
        return (
          msg?.type === type &&
          msg?.requestId === request.requestId &&
          (extra ? extra(msg) : true)
        );
      });

    // Find turn_started
    const turnStarted = findEvent("turn_started");
    expect(turnStarted).toBeDefined();

    // Find text_delta with assistant content
    const assistantEvent = findEvent(
      "text_delta",
      (msg) => msg.role === "assistant" && typeof msg.content === "string",
    );
    expect(assistantEvent).toBeDefined();

    // Find tool_use event
    const toolUseEvent = findEvent(
      "tool_use",
      (msg) => msg.toolName === "read_file",
    );
    expect(toolUseEvent).toBeDefined();

    // Find turn_complete
    const turnComplete = findEvent("turn_complete");
    expect(turnComplete).toBeDefined();

    const completeMsg = (
      turnComplete!.body.messages as Array<Record<string, unknown>>
    )[0];
    expect(completeMsg?.isError).toBe(false);
    expect(completeMsg?.requestId).toBe(request.requestId);
  });

  it("deduplicates same requestId", async () => {
    const request = makeExecRequest();

    // First request
    const res1 = await sendExecute(ctx.app, request);
    expect(res1.status).toBe(200);

    // Duplicate
    const res2 = await sendExecute(ctx.app, request);
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.duplicate).toBe(true);
  });
});
