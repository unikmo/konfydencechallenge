import { NextRequest, NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/session";
import { deletePasskey } from "@/lib/auth/webauthn";
import { canonicalUrl } from "@/lib/appUrl";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const lang = request.nextUrl.searchParams.get("lang") === "de" ? "?lang=de" : "";
  const account = await getAccount();
  if (!account) return NextResponse.redirect(canonicalUrl(`/account/sign-in${lang}`));
  const { id } = await props.params;
  await deletePasskey(account.id, id);
  return NextResponse.redirect(canonicalUrl(`/account/security${lang}`));
}
