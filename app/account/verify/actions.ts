"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { findAccountByEmail, normalizeEmail } from "@/lib/auth/account";
import { issueEmailVerification, verifyEmailCode } from "@/lib/auth/emailVerification";
import { getClientIp } from "@/lib/auth/request";
import { finishSignInAction } from "@/lib/auth/finishSignIn";
import { accountHasTotp } from "@/lib/auth/totp";
import { cookies } from "next/headers";
import { issuePendingMfa, pendingMfaCookieOptions, PENDING_MFA_COOKIE } from "@/lib/auth/pendingMfa";
import type { UiLang } from "@/lib/challenge/uiStrings";

function safeNext(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/account";
}

function verifyUrl(params: Record<string, string | boolean | undefined>, lang: UiLang): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === false) continue;
    sp.set(k, v === true ? "1" : v);
  }
  if (lang === "de") sp.set("lang", "de");
  const qs = sp.toString();
  const base = lang === "de" ? "/de/account/verify" : "/account/verify";
  return `${base}${qs ? `?${qs}` : ""}`;
}

export async function submitVerifyCode(formData: FormData): Promise<void> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const code = String(formData.get("code") ?? "").replace(/\s+/g, "");
  const next = safeNext(String(formData.get("next") ?? ""));
  const lang: UiLang = formData.get("lang") === "de" ? "de" : "en";
  const ip = getClientIp(await headers());

  const result = await verifyEmailCode(email, code, ip);
  if (!result.ok) {
    const error =
      result.reason === "rate_limited"
        ? "throttled"
        : result.reason === "expired"
          ? "expired"
          : result.reason === "too_many_attempts"
            ? "attempts"
            : "code";
    redirect(verifyUrl({ email, next, error }, lang));
  }

  if (await accountHasTotp(result.account.id)) {
    const store = await cookies();
    store.set(PENDING_MFA_COOKIE, issuePendingMfa(result.account.id), pendingMfaCookieOptions());
    redirect(`/account/sign-in?step=totp&next=${encodeURIComponent(next)}${lang === "de" ? "&lang=de" : ""}`);
  }

  await finishSignInAction(result.account);
  redirect(next);
}

export async function resendVerifyCode(formData: FormData): Promise<void> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const next = safeNext(String(formData.get("next") ?? ""));
  const lang: UiLang = formData.get("lang") === "de" ? "de" : "en";
  const ip = getClientIp(await headers());
  const account = await findAccountByEmail(email);
  if (!account) redirect(verifyUrl({ email, next, sent: true }, lang));
  if (account.emailVerifiedAt) redirect(`/account/sign-in?email=${encodeURIComponent(email)}${lang === "de" ? "&lang=de" : ""}`);

  const issued = await issueEmailVerification(account, ip, lang);
  if (!issued.ok && issued.reason === "rate_limited") redirect(verifyUrl({ email, next, error: "throttled" }, lang));
  if (!issued.ok && issued.reason === "send_failed") {
    console.error(JSON.stringify({ event: "email_verification_resend_failed" }));
  }
  redirect(verifyUrl({ email, next, sent: true }, lang));
}
