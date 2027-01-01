import { NextRequest, NextResponse } from "next/server";
import { verifyEmailLink } from "@/lib/auth/emailVerification";
import { getClientIp } from "@/lib/auth/request";
import { createSession, sessionCookieOptions, hashIp, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { claimPlayerForAccount } from "@/lib/auth/claim";
import { linkLockscreenSubscriptions } from "@/lib/lockscreens/linkToAccount";
import { KF_UID_COOKIE, KF_UID_COOKIE_OPTIONS } from "@/lib/challenge/kfUidCookie";
import { accountHasTotp } from "@/lib/auth/totp";
import { issuePendingMfa, pendingMfaCookieOptions, PENDING_MFA_COOKIE } from "@/lib/auth/pendingMfa";
import { canonicalUrl } from "@/lib/appUrl";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const nextParam = request.nextUrl.searchParams.get("next");
  const next = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/account";
  const lang = request.nextUrl.searchParams.get("lang") === "de" ? "de" : "en";
  const verifyBase = lang === "de" ? "/de/account/verify" : "/account/verify";
  const langQS = lang === "de" ? "&lang=de" : "";

  const result = await verifyEmailLink(token);
  if (!result.ok) {
    const reason = result.reason === "expired" ? "expired" : "code";
    return NextResponse.redirect(canonicalUrl(`${verifyBase}?error=${reason}${langQS}`));
  }

  if (await accountHasTotp(result.account.id)) {
    const res = NextResponse.redirect(
      canonicalUrl(`/account/sign-in?step=totp&next=${encodeURIComponent(next)}${langQS}`),
    );
    res.cookies.set(PENDING_MFA_COOKIE, issuePendingMfa(result.account.id), pendingMfaCookieOptions());
    return res;
  }

  const ip = getClientIp(request.headers);
  const { token: sessionToken, expiresAt } = await createSession(result.account.id, {
    userAgent: request.headers.get("user-agent"),
    ipHash: hashIp(ip),
  });
  const canonicalPlayerId = await claimPlayerForAccount(
    result.account,
    request.cookies.get(KF_UID_COOKIE)?.value ?? null,
  );
  await linkLockscreenSubscriptions(result.account);

  const response = NextResponse.redirect(canonicalUrl(next));
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, sessionCookieOptions(expiresAt));
  response.cookies.set(KF_UID_COOKIE, canonicalPlayerId, KF_UID_COOKIE_OPTIONS);
  return response;
}
