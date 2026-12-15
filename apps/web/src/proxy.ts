import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { verifySessionToken, type Session } from "@/lib/auth/session";
import { hasValidServiceToken } from "@/lib/auth/service-token";

export const config = {
  matcher: [
    // Everything except Next.js build assets, the icon, and common static files.
    "/((?!_next/|favicon\\.ico|.*\\.(?:png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|otf|css|js|map|txt|xml)$).*)",
  ],
};

async function readSession(request: NextRequest): Promise<Session | null> {
  try {
    return await verifySessionToken(
      request.cookies.get(SESSION_COOKIE_NAME)?.value
    );
  } catch (error) {
    // Fail closed on a misconfigured secret: the login page reports it.
    console.error("Session verification failed:", error);
    return null;
  }
}

function unauthorizedApiResponse(): NextResponse {
  return NextResponse.json(
    { error: { code: "UNAUTHORIZED", message: "Authentication required." } },
    { status: 401 }
  );
}

/**
 * Optimistic gate in front of the app (Next 16 renamed middleware to proxy).
 * Route handlers still enforce access authoritatively; this only decides
 * between "render", "redirect to /login", and "401".
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // Public auth endpoints and the login page stay reachable.
  if (pathname.startsWith("/api/auth/") || pathname === "/login") {
    const session = await readSession(request);
    if (pathname === "/login" && session) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  const session = await readSession(request);
  if (session) {
    return NextResponse.next();
  }

  // Agent channel: file reads carrying the shared service token bypass the
  // user session. Ownership is still checked by the route handler.
  if (
    pathname.startsWith("/api/files/") &&
    hasValidServiceToken(request.headers)
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return unauthorizedApiResponse();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}
