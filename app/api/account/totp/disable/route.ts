import { NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/session";
import { verifyTotpForAccount, disableTotp, accountHasTotp } from "@/lib/auth/totp";
import { canonicalUrl } from "@/lib/appUrl";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang") === "de" ? "&lang=de" : "";
  const account = await getAccount();
  if (!account) return NextResponse.redirect(canonicalUrl(`/account/sign-in${lang}`));

  if (await accountHasTotp(account.id)) {
    const form = await request.formData();
    const code = String(form.get("code") ?? "");
    // Turning it off needs the factor itself, so a stolen session alone can't.
    if (!(await verifyTotpForAccount(account.id, code))) {
      return NextResponse.redirect(canonicalUrl(`/account/security?totp=badcode${lang}`));
    }
    await disableTotp(account.id);
  }
  return NextResponse.redirect(canonicalUrl(`/account/security?totp=off${lang}`));
}
