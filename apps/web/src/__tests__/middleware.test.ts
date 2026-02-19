import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("next/server", () => ({
  NextResponse: {
    next: vi.fn(() => ({
      type: "next",
      headers: { set: vi.fn() },
    })),
    redirect: vi.fn((url: URL) => ({ type: "redirect", url: url.toString() })),
  },
}));

import { NextResponse } from "next/server";
import { middleware } from "@/middleware";

function createMockRequest(
  pathname: string,
  hasSession = false,
  hasJwt = false,
) {
  return {
    nextUrl: { pathname },
    url: `http://localhost:8888${pathname}`,
    cookies: {
      get: (name: string) => {
        if (hasJwt && name === "fennec-jwt") return { value: "test-jwt" };
        if (hasSession && name === "better-auth.session_token")
          return { value: "test-token" };
        return undefined;
      },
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
    expect(result).toMatchObject({ type: "next" });
  });

  it("allows /signup without session", () => {
    const result = middleware(createMockRequest("/signup"));
    expect(NextResponse.next).toHaveBeenCalled();
    expect(result).toMatchObject({ type: "next" });
  });

  it("allows /api/auth/* without session", () => {
    const result = middleware(createMockRequest("/api/auth/callback"));
    expect(NextResponse.next).toHaveBeenCalled();
    expect(result).toMatchObject({ type: "next" });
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
    expect(result).toMatchObject({ type: "next" });
  });

  it("redirects /login to / when session present", () => {
    const result = middleware(createMockRequest("/login", true)) as unknown as {
      url: string;
    };
    expect(NextResponse.redirect).toHaveBeenCalled();
    expect(result.url).toContain("http://localhost:8888/");
  });

  it("redirects /signup to / when session present", () => {
    const result = middleware(
      createMockRequest("/signup", true),
    ) as unknown as { url: string };
    expect(NextResponse.redirect).toHaveBeenCalled();
    expect(result.url).toContain("http://localhost:8888/");
  });

  it("passes through /dashboard when JWT cookie present", () => {
    const result = middleware(createMockRequest("/dashboard", false, true));
    expect(NextResponse.next).toHaveBeenCalled();
  });

  it("sets Authorization header when JWT cookie present", () => {
    const result = middleware(
      createMockRequest("/dashboard", false, true),
    ) as unknown as { headers: { set: typeof vi.fn } };
    expect(result.headers.set).toHaveBeenCalledWith(
      "Authorization",
      "Bearer test-jwt",
    );
  });
});
