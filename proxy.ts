import { NextRequest, NextResponse } from "next/server";
import { canonicalUrl } from "@/lib/appUrl";

const NOINDEX = "noindex, nofollow, noarchive";

function requestHost(request: NextRequest): string {
  return (request.headers.get("host") || "").split(":")[0]?.toLowerCase() || "";
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/api/admin" || pathname.startsWith("/api/admin/");
}

function isPrivatePath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/comasy/dashboard" ||
    pathname.startsWith("/comasy/dashboard/") ||
    pathname === "/api" ||
    pathname.startsWith("/api/")
  );
}

function withNoIndex(response: NextResponse, pathname: string): NextResponse {
  if (isPrivatePath(pathname)) {
    response.headers.set("X-Robots-Tag", NOINDEX);
  }
  return response;
}

function adminUnauthorized(): NextResponse {
  return new NextResponse("Authentication required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Konfydence OS"',
      "X-Robots-Tag": NOINDEX,
    },
  });
}

function gateAdmin(request: NextRequest): NextResponse {
  const adminUser = process.env.ADMIN_USER;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminUser || !adminPassword) {
    return new NextResponse("Admin access is not configured.", {
      status: 503,
      headers: { "X-Robots-Tag": NOINDEX },
    });
  }

  const authHeader = request.headers.get("authorization");

  if (authHeader?.startsWith("Basic ")) {
    const decoded = Buffer.from(authHeader.slice(6), "base64").toString("utf-8");
    const separatorIndex = decoded.indexOf(":");

    if (separatorIndex > 0) {
      const user = decoded.slice(0, separatorIndex);
      const password = decoded.slice(separatorIndex + 1);
      if (user === adminUser && password === adminPassword) {
        return withNoIndex(NextResponse.next(), request.nextUrl.pathname);
      }
    }
  }

  return adminUnauthorized();
}

// Canonical host, private-route robots headers, and HTTP Basic Auth for the
// internal Konfydence OS UI and every internal write API. Admin access fails
// closed when credentials are absent. Customer CoMaSy routes use their own
// signed tenant session and never pass through the admin gate.
export function proxy(request: NextRequest) {
  if (requestHost(request) === "www.konfydence.com") {
    const path = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    return NextResponse.redirect(canonicalUrl(path), 301);
  }

  const pathname = request.nextUrl.pathname;
  if (isAdminPath(pathname)) {
    return gateAdmin(request);
  }

  return withNoIndex(NextResponse.next(), pathname);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
