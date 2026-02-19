import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const publicPaths = ["/login", "/signup", "/api/auth"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check for JWT cookie first, then fall back to session cookie (needed for auth-page redirect)
  const jwtCookieEarly = request.cookies.get("fennec-jwt");
  const sessionTokenEarly = request.cookies.get("better-auth.session_token");
  const isAuthenticated = !!(jwtCookieEarly ?? sessionTokenEarly);

  // Redirect authenticated users away from auth pages
  if (publicPaths.some((p) => pathname.startsWith(p))) {
    if (isAuthenticated && (pathname === "/login" || pathname === "/signup")) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  const jwtCookie = jwtCookieEarly;
  const sessionToken = sessionTokenEarly;

  if (!jwtCookie && !sessionToken) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // If JWT cookie present, add Authorization header to API proxy requests
  if (jwtCookie) {
    const response = NextResponse.next();
    response.headers.set("Authorization", `Bearer ${jwtCookie.value}`);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
