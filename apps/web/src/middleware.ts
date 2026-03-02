import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/register", "/invite", "/api", "/_next", "/favicon.svg"];

const DAEMON_URL = process.env.NEXT_PUBLIC_DAEMON_URL ?? "http://localhost:4567";

// Cache the authEnabled flag for 60 seconds to avoid hammering the daemon
let cachedAuthEnabled: boolean | null = null;
let cacheExpiry = 0;

async function isAuthEnabled(): Promise<boolean> {
  const now = Date.now();
  if (cachedAuthEnabled !== null && now < cacheExpiry) {
    return cachedAuthEnabled;
  }

  try {
    const res = await fetch(`${DAEMON_URL}/api/health`, {
      signal: AbortSignal.timeout(2000),
    });
    if (res.ok) {
      const data = (await res.json()) as { authEnabled?: boolean };
      cachedAuthEnabled = data.authEnabled ?? false;
      cacheExpiry = now + 60_000;
      return cachedAuthEnabled;
    }
  } catch {
    // Daemon unreachable — assume auth is disabled (local mode)
  }

  cachedAuthEnabled = false;
  cacheExpiry = now + 10_000; // Shorter cache on failure
  return false;
}

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip public paths
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Check if auth is enabled on the daemon
  const authEnabled = await isAuthEnabled();
  if (!authEnabled) {
    return NextResponse.next();
  }

  // Check for auth token in cookie
  const token = request.cookies.get("fennec_token")?.value;
  if (token) {
    return NextResponse.next();
  }

  // No token — redirect to login
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("from", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files and images.
     * Next.js already excludes _next/static and _next/image by default
     * when using the matcher array.
     */
    "/((?!_next/static|_next/image|favicon\\.svg).*)",
  ],
};
