import { NextResponse, type NextRequest } from "next/server";

const REFRESH_COOKIE_NAME = "square_refresh_token";

function sharesRootCookieScope(request: NextRequest): boolean {
  const apiBase =
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
  try {
    const apiHost = new URL(apiBase).hostname.toLowerCase();
    const reqHost = request.nextUrl.hostname.toLowerCase();
    if (apiHost === reqHost) return true;
    // Match custom domain apex sharing (e.g. api.square.com <-> www.square.com)
    const apiParts = apiHost.split(".");
    const reqParts = reqHost.split(".");
    if (apiParts.length >= 2 && reqParts.length >= 2) {
      const apiApex = apiParts.slice(-2).join(".");
      const reqApex = reqParts.slice(-2).join(".");
      if (apiApex === reqApex && !["onrender.com", "vercel.app"].includes(apiApex)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected =
    pathname.startsWith("/admin") || pathname.startsWith("/account");

  if (!isProtected) {
    return NextResponse.next();
  }

  const hasRefreshCookie = Boolean(
    request.cookies.get(REFRESH_COOKIE_NAME)?.value
  );

  // Enforce edge redirect whenever backend cookies are readable on the request host
  // or when explicitly opted in via NEXT_PUBLIC_ENFORCE_EDGE_COOKIE_GUARD=true.
  const canInspectCookieAtEdge =
    process.env.NEXT_PUBLIC_ENFORCE_EDGE_COOKIE_GUARD === "true" ||
    sharesRootCookieScope(request);

  if (canInspectCookieAtEdge && !hasRefreshCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store, private");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
