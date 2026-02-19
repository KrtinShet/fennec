import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const publicPaths = ["/login", "/signup", "/api/auth"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths — never redirect away from auth pages
  // The (auth) layout handles redirecting authenticated users to /
  if (publicPaths.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Check for JWT cookie first, then fall back to session cookie
  const jwtCookie = request.cookies.get("fennec-jwt");
  const sessionToken = request.cookies.get("better-auth.session_token");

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
