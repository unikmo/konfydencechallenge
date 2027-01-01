import { NextResponse } from "next/server";
import { getSessionTokenFromCookie, validateSessionToken, invalidateSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { canonicalUrl } from "@/lib/appUrl";

export const dynamic = "force-dynamic";

export async function POST() {
  const token = await getSessionTokenFromCookie();
  if (token) {
    const { sessionId } = await validateSessionToken(token);
    if (sessionId) await invalidateSession(sessionId);
  }
  const response = NextResponse.redirect(canonicalUrl("/"));
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
