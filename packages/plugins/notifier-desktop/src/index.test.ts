import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Notification } from "@fennec/core";

vi.mock("node-notifier", () => ({
  default: { notify: vi.fn() },
}));

import notifier from "node-notifier";
import { manifest, create } from "./index.js";

describe("plugin-notifier-desktop", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exports correct manifest", () => {
    expect(manifest.name).toBe("desktop");
    expect(manifest.slot).toBe("notifier");
    expect(manifest.version).toBe("0.1.0");
  });

  it("create() returns a NotifierPlugin with notify method", () => {
    const plugin = create();
    expect(typeof plugin.notify).toBe("function");
  });

  it("notify calls node-notifier with title and message", async () => {
    const plugin = create();
    const notification: Notification = {
      type: "info",
      title: "Build Complete",
      body: "Task T19 finished successfully",
    };

    await plugin.notify(notification);

    expect(notifier.notify).toHaveBeenCalledWith({
      title: "Build Complete",
      message: "Task T19 finished successfully",
      sound: false,
    });
  });

  it("enables sound for action notifications", async () => {
    const plugin = create();
    const notification: Notification = {
      type: "action",
      title: "Review Required",
      body: "PR #42 needs your review",
    };

    await plugin.notify(notification);

    expect(notifier.notify).toHaveBeenCalledWith({
      title: "Review Required",
      message: "PR #42 needs your review",
      sound: true,
    });
  });

  it("enables sound for escalation notifications", async () => {
    const plugin = create();
    const notification: Notification = {
      type: "escalation",
      title: "CI Failed",
      body: "Pipeline broken on main",
    };

    await plugin.notify(notification);

    expect(notifier.notify).toHaveBeenCalledWith({
      title: "CI Failed",
      message: "Pipeline broken on main",
      sound: true,
    });
  });

  it("does not enable sound for warning notifications", async () => {
    const plugin = create();
    const notification: Notification = {
      type: "warning",
      title: "High Memory",
      body: "Agent using 90% memory",
    };

    await plugin.notify(notification);

    expect(notifier.notify).toHaveBeenCalledWith({
      title: "High Memory",
      message: "Agent using 90% memory",
      sound: false,
    });
  });
});
