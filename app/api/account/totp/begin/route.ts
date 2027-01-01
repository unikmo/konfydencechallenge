import { NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/session";
import { beginTotpEnrolment, accountHasTotp } from "@/lib/auth/totp";
import { canonicalUrl } from "@/lib/appUrl";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang") === "de" ? "?lang=de" : "";
  const account = await getAccount();
  if (!account) return NextResponse.redirect(canonicalUrl(`/account/sign-in${lang}`));
  if (await accountHasTotp(account.id)) {
    return NextResponse.redirect(canonicalUrl(`/account/security${lang}`));
  }
  await beginTotpEnrolment(account);
  return NextResponse.redirect(canonicalUrl(`/account/security/totp${lang}`));
}
