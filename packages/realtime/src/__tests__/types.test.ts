import { describe, it, expect } from "vitest";
import { parseChannelId } from "../types";

describe("parseChannelId", () => {
  it("parses thread channel", () => {
    expect(parseChannelId("thread:abc-123")).toEqual({
      type: "thread",
      id: "abc-123",
    });
  });

  it("parses user channel", () => {
    expect(parseChannelId("user:usr-1")).toEqual({
      type: "user",
      id: "usr-1",
    });
  });

  it("parses sandbox channel with subId", () => {
    expect(parseChannelId("sandbox:sb1:docker")).toEqual({
      type: "sandbox",
      id: "sb1",
      subId: "docker",
    });
  });

  it("returns null for empty string", () => {
    expect(parseChannelId("")).toBeNull();
  });

  it("returns null for thread: with empty id", () => {
    expect(parseChannelId("thread:")).toBeNull();
  });

  it("returns null for user: with empty id", () => {
    expect(parseChannelId("user:")).toBeNull();
  });

  it("returns null for sandbox: with missing parts", () => {
    expect(parseChannelId("sandbox:")).toBeNull();
  });

  it("returns null for sandbox:a: with empty subId", () => {
    expect(parseChannelId("sandbox:a:")).toBeNull();
  });

  it("returns null for unknown prefix", () => {
    expect(parseChannelId("foo:bar")).toBeNull();
  });
});
