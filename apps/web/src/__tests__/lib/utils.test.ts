import { describe, it, expect } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("merges multiple class strings", () => {
    expect(cn("foo", "bar")).toBe("foo bar");
  });

  it("handles conditional values (false, undefined, null)", () => {
    expect(cn("base", false && "hidden", undefined, null)).toBe("base");
  });

  it("resolves Tailwind conflicts with last-wins", () => {
    expect(cn("px-4", "px-2")).toBe("px-2");
    expect(cn("text-red-500", "text-blue-500")).toBe("text-blue-500");
  });
});
