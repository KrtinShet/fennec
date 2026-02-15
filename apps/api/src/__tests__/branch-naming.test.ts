import { describe, it, expect } from "vitest";
import { generateBranchName, slugify } from "../services/branch-naming";

describe("slugify", () => {
  it("lowercases and replaces spaces", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });

  it("removes special characters", () => {
    expect(slugify("fix: bug #123")).toBe("fix-bug-123");
  });

  it("collapses multiple hyphens", () => {
    expect(slugify("a---b")).toBe("a-b");
  });

  it("trims leading/trailing hyphens", () => {
    expect(slugify("-hello-")).toBe("hello");
  });

  it("handles unicode characters", () => {
    expect(slugify("café résumé")).toBe("cafe-resume");
  });

  it("truncates to 50 chars", () => {
    const long = "a".repeat(60);
    expect(slugify(long).length).toBeLessThanOrEqual(50);
  });

  it("handles empty string", () => {
    expect(slugify("")).toBe("");
  });
});

describe("generateBranchName", () => {
  const fakeId = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

  it("produces fennec/ prefix with slug and hash", () => {
    const name = generateBranchName("Fix auth bug", fakeId);
    expect(name).toBe("fennec/fix-auth-bug-a1b2c3");
  });

  it("handles empty title", () => {
    const name = generateBranchName("", fakeId);
    expect(name).toMatch(/^fennec\//);
  });

  it("handles special characters in title", () => {
    const name = generateBranchName("feat: add @mentions & #tags!", fakeId);
    expect(name).not.toContain("@");
    expect(name).not.toContain("&");
    expect(name).not.toContain("!");
  });

  it("produces valid git branch names (no double dots)", () => {
    const name = generateBranchName("test..case", fakeId);
    expect(name).not.toContain("..");
  });
});
