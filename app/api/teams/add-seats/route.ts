import { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export async function POST() {
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  return NextResponse.json({ error: "Request a written institutional quote for seat changes; no new card charges.", quoteUrl: "/contact?topic=institution-workplace" }, { status: 410 });
}
