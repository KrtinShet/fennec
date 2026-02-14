import { describe, it, expect, afterEach } from "vitest";
import { getDefaultProvider } from "../provider.js";

describe("getDefaultProvider", () => {
  const originalEnv = process.env.SANDBOX_PROVIDER;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.SANDBOX_PROVIDER;
    } else {
      process.env.SANDBOX_PROVIDER = originalEnv;
    }
  });

  it("defaults to docker when env not set", () => {
    delete process.env.SANDBOX_PROVIDER;
    expect(getDefaultProvider()).toBe("docker");
  });

  it("reads e2b from env", () => {
    process.env.SANDBOX_PROVIDER = "e2b";
    expect(getDefaultProvider()).toBe("e2b");
  });

  it("reads docker from env", () => {
    process.env.SANDBOX_PROVIDER = "docker";
    expect(getDefaultProvider()).toBe("docker");
  });

  it("defaults to docker for invalid env values", () => {
    process.env.SANDBOX_PROVIDER = "invalid";
    expect(getDefaultProvider()).toBe("docker");
  });
});
