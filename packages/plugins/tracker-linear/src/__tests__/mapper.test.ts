import { describe, it, expect } from "vitest";
import {
  toLinearPriority,
  fromLinearPriority,
  toLinearStateName,
  fromLinearStateName,
  toTrackerIssue,
  toLinearSearchParams,
} from "../mapper.js";
import type { LinearIssue } from "../types.js";

describe("mapper", () => {
  // ---- Priority mapping ----

  describe("toLinearPriority", () => {
    it("maps known Fennec priorities to Linear numbers", () => {
      expect(toLinearPriority("urgent")).toBe(1);
      expect(toLinearPriority("high")).toBe(2);
      expect(toLinearPriority("medium")).toBe(3);
      expect(toLinearPriority("low")).toBe(4);
      expect(toLinearPriority("none")).toBe(0);
    });

    it("is case-insensitive", () => {
      expect(toLinearPriority("HIGH")).toBe(2);
      expect(toLinearPriority("Medium")).toBe(3);
    });

    it("returns 0 for unknown priority", () => {
      expect(toLinearPriority("critical")).toBe(0);
      expect(toLinearPriority("")).toBe(0);
    });
  });

  describe("fromLinearPriority", () => {
    it("maps Linear numbers to Fennec priority strings", () => {
      expect(fromLinearPriority(0)).toBe("none");
      expect(fromLinearPriority(1)).toBe("urgent");
      expect(fromLinearPriority(2)).toBe("high");
      expect(fromLinearPriority(3)).toBe("medium");
      expect(fromLinearPriority(4)).toBe("low");
    });

    it("returns 'none' for unknown priority number", () => {
      expect(fromLinearPriority(5)).toBe("none");
      expect(fromLinearPriority(-1)).toBe("none");
    });
  });

  // ---- Status/state mapping ----

  describe("toLinearStateName", () => {
    it("maps Fennec statuses to Linear state names", () => {
      expect(toLinearStateName("backlog")).toBe("Backlog");
      expect(toLinearStateName("todo")).toBe("Todo");
      expect(toLinearStateName("in-progress")).toBe("In Progress");
      expect(toLinearStateName("in_progress")).toBe("In Progress");
      expect(toLinearStateName("review")).toBe("In Review");
      expect(toLinearStateName("done")).toBe("Done");
      expect(toLinearStateName("cancelled")).toBe("Cancelled");
    });

    it("passes through unknown statuses", () => {
      expect(toLinearStateName("custom-state")).toBe("custom-state");
    });
  });

  describe("fromLinearStateName", () => {
    it("maps Linear state names to Fennec statuses", () => {
      expect(fromLinearStateName("Triage")).toBe("backlog");
      expect(fromLinearStateName("Backlog")).toBe("backlog");
      expect(fromLinearStateName("Todo")).toBe("todo");
      expect(fromLinearStateName("In Progress")).toBe("in-progress");
      expect(fromLinearStateName("In Review")).toBe("review");
      expect(fromLinearStateName("Done")).toBe("done");
      expect(fromLinearStateName("Cancelled")).toBe("cancelled");
      expect(fromLinearStateName("Canceled")).toBe("cancelled");
    });

    it("lowercases unknown state names", () => {
      expect(fromLinearStateName("Custom State")).toBe("custom state");
    });
  });

  // ---- Issue mapping ----

  describe("toTrackerIssue", () => {
    it("converts a LinearIssue to TrackerIssue", () => {
      const linearIssue: LinearIssue = {
        id: "abc-123",
        identifier: "FEN-42",
        title: "Add authentication",
        description: "Implement OAuth2",
        priority: 2,
        state: { id: "s1", name: "In Progress" },
        team: { id: "t1", name: "Engineering" },
        url: "https://linear.app/team/issue/FEN-42",
        labels: {
          nodes: [
            { id: "l1", name: "feature" },
            { id: "l2", name: "backend" },
          ],
        },
      };

      const result = toTrackerIssue(linearIssue);

      expect(result).toEqual({
        id: "abc-123",
        title: "Add authentication",
        description: "Implement OAuth2",
        status: "in-progress",
        priority: "high",
        labels: ["feature", "backend"],
      });
    });

    it("handles null description", () => {
      const linearIssue: LinearIssue = {
        id: "abc-456",
        identifier: "FEN-43",
        title: "Bug fix",
        description: null,
        priority: 1,
        state: { id: "s2", name: "Todo" },
        team: { id: "t1", name: "Engineering" },
        url: "https://linear.app/team/issue/FEN-43",
        labels: { nodes: [] },
      };

      const result = toTrackerIssue(linearIssue);

      expect(result.description).toBe("");
      expect(result.status).toBe("todo");
      expect(result.priority).toBe("urgent");
      expect(result.labels).toEqual([]);
    });
  });

  // ---- Search params ----

  describe("toLinearSearchParams", () => {
    it("returns wildcard for empty filter", () => {
      const params = toLinearSearchParams({});
      expect(params.query).toBe("*");
      expect(params.stateFilter).toBeUndefined();
      expect(params.priorityFilter).toBeUndefined();
    });

    it("includes status in search query", () => {
      const params = toLinearSearchParams({ status: "in-progress" });
      expect(params.query).toContain("In Progress");
      expect(params.stateFilter).toBe("In Progress");
    });

    it("includes label in search query", () => {
      const params = toLinearSearchParams({ label: "bug" });
      expect(params.query).toContain("bug");
    });

    it("includes priority filter", () => {
      const params = toLinearSearchParams({ priority: "high" });
      expect(params.priorityFilter).toBe(2);
    });

    it("combines multiple filters", () => {
      const params = toLinearSearchParams({
        status: "todo",
        label: "feature",
        priority: "medium",
      });
      expect(params.query).toContain("Todo");
      expect(params.query).toContain("feature");
      expect(params.stateFilter).toBe("Todo");
      expect(params.priorityFilter).toBe(3);
    });
  });
});
