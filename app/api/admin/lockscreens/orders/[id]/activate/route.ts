import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordBankTransfer } from "@/lib/lockscreens/bankTransfer";

// Basic Auth is enforced by proxy.ts. Never accept payment confirmation from a customer.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Cross-site action rejected." }, { status: 403 });
  }
  const { id } = await params;
  const form = await request.formData();
  const action = String(form.get("action") ?? "");
  const order = await prisma.lockscreenOrder.findUnique({ where: { id }, include: { tenant: true } });
  if (!order?.tenant) return NextResponse.json({ error: "Order or tenant not found" }, { status: 404 });
  try {
    if (action === "revoke") {
      await prisma.$transaction([
        prisma.lockscreenTenant.update({ where: { id: order.tenant.id }, data: { tokenStatus: "expired" } }),
        prisma.lockscreenOrder.update({ where: { id }, data: { status: "cancelled" } }),
      ]);
    } else if (action === "record_transfer") {
      const amount = String(form.get("amount") ?? "").trim();
      if (!/^\d{1,7}(\.\d{1,2})?$/.test(amount)) return NextResponse.json({ error: "Enter the exact received amount." }, { status: 400 });
      await recordBankTransfer({
        orderId: id,
        invoiceReference: String(form.get("invoiceReference") ?? ""),
        amountMinor: Math.round(Number(amount) * 100),
        paidAt: new Date(String(form.get("paidAt") ?? "")),
        confirmed: form.get("confirmed") === "yes",
      });
    } else if (action === "activate" && (order.stripeInvoiceId || order.shopifyOrderId)) {
      // Historical payments are managed under their original terms.
      if (order.stripeInvoiceId && order.stripeInvoiceStatus !== "paid") return NextResponse.json({ error: "Legacy invoice not paid." }, { status: 409 });
      await prisma.$transaction([
        prisma.lockscreenTenant.update({ where: { id: order.tenant.id }, data: { tokenStatus: "active" } }),
        prisma.lockscreenOrder.update({ where: { id }, data: { status: "confirmed" } }),
      ]);
    } else return NextResponse.json({ error: "Record a verified bank transfer first." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not record payment." }, { status: 409 });
  }
  return NextResponse.redirect(new URL(`/admin/lockscreens/orders/${id}`, request.url), 303);
}
