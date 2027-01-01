import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import type { Account } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendTransactionalEmail, escapeHtml } from "@/lib/mail";
import { consumeRateLimit, rateLimitKey } from "./rateLimit";
import { markEmailVerified } from "./account";
import { normalizeEmail } from "./email";
import type { UiLang } from "@/lib/challenge/uiStrings";

const CODE_TTL_MS = 30 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://konfydence.com";

function pepper(): string {
  return process.env.AUTH_SECRET || process.env.DATABASE_URL || "kf-fallback-pepper";
}
function hashCode(email: string, code: string): string {
  return createHash("sha256").update(`${pepper()}\0verify-code\0${email}\0${code}`).digest("hex");
}
function hashLinkToken(token: string): string {
  return createHash("sha256").update(`${pepper()}\0verify-link\0${token}`).digest("hex");
}
function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export type IssueVerificationResult =
  | { ok: true }
  | { ok: false; reason: "already_verified" | "rate_limited" | "send_failed"; retryAfterMs?: number };

export async function issueEmailVerification(
  account: Account,
  ip: string | null,
  lang: UiLang = "en",
): Promise<IssueVerificationResult> {
  if (account.emailVerifiedAt) return { ok: false, reason: "already_verified" };

  const email = normalizeEmail(account.email);
  const emailKey = rateLimitKey(`email\0${email}`);
  const burst = await consumeRateLimit({
    scope: "email_verify_issue",
    key: emailKey,
    limit: 4,
    windowMs: 15 * 60 * 1000,
  });
  if (!burst.ok) return { ok: false, reason: "rate_limited", retryAfterMs: burst.retryAfterMs };
  if (ip) {
    const perIp = await consumeRateLimit({
      scope: "email_verify_ip",
      key: rateLimitKey(`ip\0${ip}`),
      limit: 20,
      windowMs: 60 * 60 * 1000,
    });
    if (!perIp.ok) return { ok: false, reason: "rate_limited", retryAfterMs: perIp.retryAfterMs };
  }

  const code = generateCode();
  const linkToken = randomBytes(24).toString("base64url");
  await prisma.emailVerification.create({
    data: {
      accountId: account.id,
      email,
      codeHash: hashCode(email, code),
      linkTokenHash: hashLinkToken(linkToken),
      ipHash: ip ? rateLimitKey(`ip\0${ip}`) : null,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });

  const de = lang === "de";
  const verifyPath = de ? "/de/account/verify" : "/account/verify";
  const link = `${APP_URL}${verifyPath}/link?token=${encodeURIComponent(linkToken)}${de ? "&lang=de" : ""}`;
  const subject = de ? "Bestätige deine Konfydence-E-Mail" : "Confirm your Konfydence email";
  const html = de
    ? `<div style="font-family:Georgia,'Times New Roman',serif;color:#111417;max-width:520px;">
        <p style="font-size:18px;">Bestätige deine E-Mail.</p>
        <p>Dein Code: <strong style="letter-spacing:.2em;">${escapeHtml(code)}</strong></p>
        <p>Er läuft in 30 Minuten ab.</p>
        <p style="margin:24px 0;"><a href="${escapeHtml(link)}" style="background:#111417;color:#fffdf9;padding:12px 22px;text-decoration:none;border-radius:4px;display:inline-block;">E-Mail bestätigen</a></p>
      </div>`
    : `<div style="font-family:Georgia,'Times New Roman',serif;color:#111417;max-width:520px;">
        <p style="font-size:18px;">Confirm your email.</p>
        <p>Your code: <strong style="letter-spacing:.2em;">${escapeHtml(code)}</strong></p>
        <p>It expires in 30 minutes.</p>
        <p style="margin:24px 0;"><a href="${escapeHtml(link)}" style="background:#111417;color:#fffdf9;padding:12px 22px;text-decoration:none;border-radius:4px;display:inline-block;">Confirm email</a></p>
      </div>`;

  const sent = await sendTransactionalEmail({
    to: email,
    subject,
    html,
    text: de
      ? `Bestätige deine E-Mail.\nCode: ${code}\nLink: ${link}\nGültig 30 Minuten.`
      : `Confirm your email.\nCode: ${code}\nLink: ${link}\nValid for 30 minutes.`,
    tags: ["account", "email-verification"],
  });
  if (!sent) {
    console.error(JSON.stringify({ event: "email_verification_send_failed" }));
    return { ok: false, reason: "send_failed" };
  }
  return { ok: true };
}

export type VerifyEmailResult =
  | { ok: true; account: Account }
  | { ok: false; reason: "invalid" | "expired" | "too_many_attempts" | "rate_limited" };

export async function verifyEmailCode(rawEmail: string, code: string, ip: string | null): Promise<VerifyEmailResult> {
  const email = normalizeEmail(rawEmail);
  const attemptKey = ip ? rateLimitKey(`verify-email\0${email}\0${ip}`) : rateLimitKey(`verify-email\0${email}`);
  const guard = await consumeRateLimit({ scope: "email_verify_attempt", key: attemptKey, limit: 15, windowMs: 15 * 60 * 1000 });
  if (!guard.ok) return { ok: false, reason: "rate_limited" };

  const row = await prisma.emailVerification.findFirst({
    where: { email, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!row) return { ok: false, reason: "invalid" };
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: "expired" };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "too_many_attempts" };

  const expected = Buffer.from(row.codeHash, "hex");
  const actual = Buffer.from(hashCode(email, code.trim()), "hex");
  const match = expected.length === actual.length && timingSafeEqual(expected, actual);
  if (!match) {
    await prisma.emailVerification.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, reason: "invalid" };
  }

  await prisma.emailVerification.update({ where: { id: row.id }, data: { consumedAt: new Date() } });
  const account = await markEmailVerified(row.accountId);
  return { ok: true, account };
}

export async function verifyEmailLink(token: string): Promise<VerifyEmailResult> {
  if (!token) return { ok: false, reason: "invalid" };
  const row = await prisma.emailVerification.findUnique({ where: { linkTokenHash: hashLinkToken(token) } });
  if (!row || row.consumedAt) return { ok: false, reason: "invalid" };
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: "expired" };
  await prisma.emailVerification.update({ where: { id: row.id }, data: { consumedAt: new Date() } });
  const account = await markEmailVerified(row.accountId);
  return { ok: true, account };
}
