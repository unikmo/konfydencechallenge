import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { readAgeBand } from "@/lib/challenge/ageGate";
import {
  ensureVisitorUser,
  isGuestEmail,
} from "@/lib/challenge/startSessionUtil";
import { findOrCreateAccountWithFlag } from "@/lib/auth/account";
import { issueEmailVerification } from "@/lib/auth/emailVerification";
import { getClientIp } from "@/lib/auth/request";
import { notifyAdmin } from "@/lib/mail/adminNotify";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 60 * 60 * 24 * 365,
  path: "/",
};

function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/challenge";
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.redirect(new URL("/challenge/register?error=invalid", request.url));
  }
  const lang = String(formData.get("lang") ?? "") === "de" ? "de" : "en";
  const registerPath = lang === "de" ? "/de/challenge/registrieren" : "/challenge/register";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const consent = String(formData.get("consent") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || consent !== "yes") {
    return NextResponse.redirect(
      new URL(registerPath + "?error=invalid&next=" + encodeURIComponent(next), request.url)
    );
  }

  const band = readAgeBand(request.headers.get("cookie"));
  if (!band || band === "under13" || (band === "13to15" && String(formData.get("parent") ?? "") !== "yes")) {
    return NextResponse.redirect(
      new URL(registerPath + "?error=age&next=" + encodeURIComponent(next), request.url),
      303
    );
  }

  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(/(?:^|;\s*)kf_uid=([^;]+)/);
  const existingKfUid = match?.[1];
  const kfUid = existingKfUid ?? randomUUID();
  const user = await ensureVisitorUser(kfUid);
  const existingEmailUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingEmailUser && existingEmailUser.id !== user.id) {
    const response = NextResponse.redirect(
      new URL(registerPath + "?error=already-used&next=" + encodeURIComponent(next), request.url)
    );
    if (!existingKfUid) response.cookies.set("kf_uid", kfUid, COOKIE_OPTIONS);
    return response;
  }

  if (!isGuestEmail(user.email) && user.email !== email) {
    return NextResponse.redirect(
      new URL(registerPath + "?error=already-used&next=" + encodeURIComponent(next), request.url)
    );
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { email },
  });

  const { account, created } = await findOrCreateAccountWithFlag(email);
  const accountHasPlayer = await prisma.user.findFirst({
    where: { accountId: account.id },
    select: { id: true },
  });
  if (!accountHasPlayer || accountHasPlayer.id === user.id) {
    await prisma.user.update({ where: { id: user.id }, data: { accountId: account.id } }).catch(() => {});
  }

  if (created) {
    notifyAdmin({
      eventType: "Registration",
      userName: email.split("@")[0] || "Unknown",
      userEmail: email,
      details: { source: "challenge-register" },
      actionTaken: `Account ${account.id} created; verification required`,
    });
  }

  const responseHeaders = request.headers;
  if (!account.emailVerifiedAt) {
    const issued = await issueEmailVerification(account, getClientIp(responseHeaders), lang);
    if (!issued.ok && issued.reason === "send_failed") {
      console.error(JSON.stringify({ event: "register_verification_send_failed", accountId: account.id }));
    }
    const verifyPath = lang === "de" ? "/de/account/verify" : "/account/verify";
    const verifyUrl = new URL(verifyPath, request.url);
    verifyUrl.searchParams.set("email", email);
    verifyUrl.searchParams.set("next", next);
    if (lang === "de") verifyUrl.searchParams.set("lang", "de");
    const response = NextResponse.redirect(verifyUrl);
    if (!existingKfUid) response.cookies.set("kf_uid", kfUid, COOKIE_OPTIONS);
    return response;
  }

  const response = NextResponse.redirect(new URL(next, request.url));
  if (!existingKfUid) response.cookies.set("kf_uid", kfUid, COOKIE_OPTIONS);
  return response;
}
