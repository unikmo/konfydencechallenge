import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeEmail, isValidEmail } from "@/lib/auth/email";
import { findOrCreateAccountWithFlag } from "@/lib/auth/account";
import { issueEmailVerification } from "@/lib/auth/emailVerification";
import { getClientIp } from "@/lib/auth/request";
import { sendChallengeResultEmail } from "@/lib/challenge/sendResultEmail";
import { isGuestEmail } from "@/lib/challenge/startSessionUtil";
import { readAgeBand } from "@/lib/challenge/ageGate";
import { notifyAdmin } from "@/lib/mail/adminNotify";
import { canonicalUrl } from "@/lib/appUrl";

export const dynamic = "force-dynamic";

// The results gate: a player who has finished a free check enters their email
// to receive/see the result. The address is stored unverified. The account is
// activated only after a one-click link or 6-digit code. Results stay on this
// device via kf_uid; a session is created after verification.

export async function POST(request: NextRequest, props: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await props.params;
  const resultsUrl = canonicalUrl(`/challenge/session/${sessionId}/results`);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    resultsUrl.searchParams.set("claim", "invalid");
    return NextResponse.redirect(resultsUrl);
  }
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const consent = String(form.get("consent") ?? "");
  const lang = String(form.get("lang") ?? "") === "de" ? "de" : "en";

  if (readAgeBand(request.headers.get("cookie")) !== "16plus") {
    resultsUrl.searchParams.set("claim", "age");
    return NextResponse.redirect(resultsUrl);
  }

  const kfUid = request.cookies.get("kf_uid")?.value;
  if (!kfUid) {
    resultsUrl.searchParams.set("claim", "nosession");
    return NextResponse.redirect(resultsUrl);
  }
  if (!isValidEmail(email) || consent !== "yes") {
    resultsUrl.searchParams.set("claim", "invalid");
    return NextResponse.redirect(resultsUrl);
  }

  const session = await prisma.challengeSession.findUnique({
    where: { id: sessionId },
    select: { id: true, userId: true, user: { select: { id: true, email: true } } },
  });
  if (!session || session.userId !== kfUid) {
    resultsUrl.searchParams.set("claim", "nosession");
    return NextResponse.redirect(resultsUrl);
  }

  const otherUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (otherUser && otherUser.id !== session.userId) {
    resultsUrl.searchParams.set("claim", "used");
    return NextResponse.redirect(resultsUrl);
  }

  const { account, created } = await findOrCreateAccountWithFlag(email);
  const accountHasPlayer = await prisma.user.findFirst({
    where: { accountId: account.id },
    select: { id: true },
  });

  if (!isGuestEmail(session.user.email) && session.user.email !== email) {
    resultsUrl.searchParams.set("claim", "changed");
    return NextResponse.redirect(resultsUrl);
  }

  await prisma.user.update({
    where: { id: session.userId },
    data: {
      email,
      ...(accountHasPlayer && accountHasPlayer.id !== session.userId ? {} : { accountId: account.id }),
    },
  });

  if (created) {
    notifyAdmin({
      eventType: "Registration",
      userName: email.split("@")[0] || "Unknown",
      userEmail: email,
      details: { source: "results-claim", sessionId },
      actionTaken: `Account ${account.id} created; verification required`,
    });
  }

  await sendChallengeResultEmail(sessionId).catch(() => {});

  if (!account.emailVerifiedAt) {
    const ip = getClientIp(request.headers);
    const issued = await issueEmailVerification(account, ip, lang);
    if (!issued.ok && issued.reason === "send_failed") {
      console.error(JSON.stringify({ event: "claim_verification_send_failed", accountId: account.id }));
    }
    const verifyPath = lang === "de" ? "/de/account/verify" : "/account/verify";
    const verifyUrl = canonicalUrl(verifyPath);
    verifyUrl.searchParams.set("email", email);
    verifyUrl.searchParams.set("next", `/challenge/session/${sessionId}/results`);
    if (lang === "de") verifyUrl.searchParams.set("lang", "de");
    return NextResponse.redirect(verifyUrl);
  }

  return NextResponse.redirect(resultsUrl);
}
