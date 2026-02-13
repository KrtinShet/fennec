import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("next/server", () => ({
  NextResponse: {
    next: vi.fn(() => ({ type: "next" })),
    redirect: vi.fn((url: URL) => ({ type: "redirect", url: url.toString() })),
  },
}));

import { NextResponse } from "next/server";
import { middleware } from "@/middleware";

function createMockRequest(pathname: string, hasSession = false) {
  return {
    nextUrl: { pathname },
    url: `http://localhost:3000${pathname}`,
    cookies: {
      get: (name: string) =>
        hasSession && name === "better-auth.session_token"
          ? { value: "test-token" }
          : undefined,
    },
  } as unknown as NextRequest;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("middleware", () => {
  it("allows /login without session", () => {
    const result = middleware(createMockRequest("/login"));
    expect(NextResponse.next).toHaveBeenCalled();
    expect(result).toEqual({ type: "next" });
  });

  it("allows /signup without session", () => {
    const result = middleware(createMockRequest("/signup"));
    expect(NextResponse.next).toHaveBeenCalled();
    expect(result).toEqual({ type: "next" });
  });

  it("allows /api/auth/* without session", () => {
    const result = middleware(createMockRequest("/api/auth/callback"));
    expect(NextResponse.next).toHaveBeenCalled();
    expect(result).toEqual({ type: "next" });
  });

  it("redirects /dashboard to /login when no session", () => {
    const result = middleware(createMockRequest("/dashboard")) as unknown as {
      url: string;
    };
    expect(NextResponse.redirect).toHaveBeenCalled();
    expect(result.url).toContain("/login");
  });

  it("passes through /dashboard when session present", () => {
    const result = middleware(createMockRequest("/dashboard", true));
    expect(NextResponse.next).toHaveBeenCalled();
    expect(result).toEqual({ type: "next" });
  });

  it("redirects /login to / when session present", () => {
    const result = middleware(createMockRequest("/login", true)) as unknown as {
      url: string;
    };
    expect(NextResponse.redirect).toHaveBeenCalled();
    expect(result.url).toContain("http://localhost:3000/");
  });

  it("redirects /signup to / when session present", () => {
    const result = middleware(
      createMockRequest("/signup", true),
    ) as unknown as { url: string };
    expect(NextResponse.redirect).toHaveBeenCalled();
    expect(result.url).toContain("http://localhost:3000/");
  });
});
