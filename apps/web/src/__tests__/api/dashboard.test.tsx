import { renderHook, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { useGetDashboard } from "@/api/dashboard";
import { useGetActivity } from "@/api/activity";
import { useGetCosts } from "@/api/cost";
import { createWrapper } from "../utils/wrapper";
import {
  getActivityByProject,
  getCostsByProject,
  logActivity,
} from "@/api/mock/store";

const PROJ_ACME_FE = "proj_ac01fe";
const WS_ACME = "ws_a1b2c3d4";

// ─── useGetActivity ─────────────────────────────────────────────────────

describe("useGetActivity", () => {
  it("returns activity events for a project", async () => {
    const { result } = renderHook(() => useGetActivity(PROJ_ACME_FE), {
      wrapper: createWrapper(),
    });

    expect(result.current.eventsLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.eventsLoading).toBe(false);
    });

    const expected = getActivityByProject(PROJ_ACME_FE);
    expect(result.current.events).toHaveLength(expected.length);
    expect(result.current.eventsError).toBeNull();
  });

  it("returns empty for unknown project", async () => {
    const { result } = renderHook(() => useGetActivity("proj_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.eventsLoading).toBe(false);
    });

    expect(result.current.events).toHaveLength(0);
    expect(result.current.eventsEmpty).toBe(true);
  });

  it("respects limit option", async () => {
    const { result } = renderHook(
      () => useGetActivity(PROJ_ACME_FE, { limit: 2 }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current.eventsLoading).toBe(false);
    });

    expect(result.current.events.length).toBeLessThanOrEqual(2);
  });
});

// ─── useGetCosts ────────────────────────────────────────────────────────

describe("useGetCosts", () => {
  it("returns cost data for a project with mock costs", async () => {
    const { result } = renderHook(() => useGetCosts(PROJ_ACME_FE), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.costsLoading).toBe(false);
    });

    const expected = getCostsByProject(PROJ_ACME_FE);
    expect(result.current.summary).toBeDefined();
    expect(result.current.summary?.total_usd).toBe(expected?.summary.total_usd);
    expect(result.current.costsError).toBeNull();
  });

  it("returns null summary for unknown project", async () => {
    const { result } = renderHook(() => useGetCosts("proj_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.costsLoading).toBe(false);
    });

    expect(result.current.summary).toBeNull();
  });
});

// ─── useGetDashboard ────────────────────────────────────────────────────

describe("useGetDashboard", () => {
  it("returns aggregated dashboard data", async () => {
    const { result } = renderHook(() => useGetDashboard(PROJ_ACME_FE), {
      wrapper: createWrapper(),
    });

    expect(result.current.dashboardLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.dashboardLoading).toBe(false);
    });

    expect(result.current.dashboardError).toBeNull();
    expect(result.current.sprintProgress).toBeDefined();
    expect(result.current.costBurn).toBeDefined();
    expect(Array.isArray(result.current.runningTasks)).toBe(true);
    expect(Array.isArray(result.current.recentActivity)).toBe(true);
  });

  it("returns defaults for unknown project", async () => {
    const { result } = renderHook(() => useGetDashboard("proj_nonexistent"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.dashboardLoading).toBe(false);
    });

    expect(result.current.runningTasks).toHaveLength(0);
    expect(result.current.sprintProgress.percentage).toBe(0);
    expect(result.current.recentActivity).toHaveLength(0);
  });
});

// ─── logActivity store function ─────────────────────────────────────────

describe("logActivity", () => {
  it("adds an activity event to the store", () => {
    const beforeCount = getActivityByProject(PROJ_ACME_FE).length;

    const id = logActivity(
      "task_started",
      "Test task started",
      PROJ_ACME_FE,
      WS_ACME,
    );

    expect(id).toBeDefined();

    const afterCount = getActivityByProject(PROJ_ACME_FE).length;
    expect(afterCount).toBe(beforeCount + 1);

    const events = getActivityByProject(PROJ_ACME_FE);
    const added = events.find((e) => e.id === id);
    expect(added).toBeDefined();
    expect(added!.type).toBe("task_started");
    expect(added!.description).toBe("Test task started");
  });
});
