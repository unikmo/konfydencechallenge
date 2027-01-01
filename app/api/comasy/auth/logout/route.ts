import { NextRequest, NextResponse } from "next/server";
import { CUSTOMER_COOKIE_NAME } from "@/lib/comasyAuth";
import { canonicalUrl } from "@/lib/appUrl";

export async function POST(request: NextRequest) {
  const response = NextResponse.redirect(canonicalUrl(`/comasy/dashboard/login${request.cookies.get("kf_lang")?.value === "de" ? "?lang=de" : ""}`), 303);
  response.cookies.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
