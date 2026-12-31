import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import { isConsumerSku, isSubscriptionSku, isTeamSku } from "@/lib/stripe/catalog";

export const dynamic = "force-dynamic";

// No new card checkout sessions. Legacy purchases and webhook fulfilment remain intact.
export async function POST(request: NextRequest) {
  const { allowed } = rateLimit(`checkout:${getClientIp(request)}`, 10, 60_000);
  if (!allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const body = await request.json().catch(() => null);
  const sku = typeof body?.sku === "string" ? body.sku : "";
  if (!isConsumerSku(sku) && !isSubscriptionSku(sku) && !isTeamSku(sku))
    return NextResponse.json({ error: "This item is not available for purchase." }, { status: 400 });
  const de = body.locale === "de";
  return NextResponse.json({
    error: de ? "Neue Lizenzen nur für Organisationen auf Rechnung und per Überweisung." : "New licences are available to organisations by invoice and bank transfer only.",
    quoteUrl: de ? "/de/kontakt?topic=institution-pilot" : "/contact?topic=institution-pilot",
  }, { status: 410 });
}
