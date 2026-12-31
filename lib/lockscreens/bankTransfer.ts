import { prisma } from "../prisma";

export const RENEWAL_WINDOW_DAYS = 45;
export const renewalDue = (end: Date | null, now: Date) => Boolean(end && end.getTime() <= now.getTime() + RENEWAL_WINDOW_DAYS * 86400000);

export function nextAnnualTerm(now: Date, priorEnd: Date | null, first: boolean) {
  const start = !first && priorEnd && priorEnd > now ? new Date(priorEnd) : new Date(now);
  const end = new Date(start);
  // Clamp leap-day anniversaries to the last day of February.
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  if (end.getUTCMonth() !== start.getUTCMonth()) end.setUTCDate(0);
  return { start, end };
}

export async function recordBankTransfer(input: {
  orderId: string; invoiceReference: string; amountMinor: number; paidAt: Date; confirmed: boolean;
}) {
  const reference = input.invoiceReference.trim().toUpperCase();
  const now = new Date();
  if (!input.confirmed || !/^[A-Z0-9][A-Z0-9._/ -]{1,79}$/.test(reference) ||
      !Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0 ||
      !Number.isFinite(input.paidAt.getTime()) || input.paidAt > now)
    throw new Error("Verify the bank deposit, invoice number, amount and payment date.");
  return prisma.$transaction(async tx => {
    const order = await tx.lockscreenOrder.findUnique({ where: { id: input.orderId }, include: { tenant: true } });
    if (!order?.tenant || !["school", "workplace"].includes(order.tenant.kind) ||
        order.stripeInvoiceId || order.shopifyOrderId || order.status === "cancelled")
      throw new Error("Not an eligible institutional bank-transfer order.");
    const existing = await tx.bankTransferReceipt.findUnique({ where: { invoiceReference: reference } });
    if (existing) {
      if (existing.orderId === order.id && existing.amountMinor === input.amountMinor) return existing;
      throw new Error("Invoice reference already recorded.");
    }
    const previous = await tx.bankTransferReceipt.findFirst({ where: { orderId: order.id }, orderBy: { createdAt: "desc" } });
    // Preserve existing legacy access. For an existing confirmed order with no receipt,
    // start a renewal only when its original term is about to end.
    const first = order.status === "quote_issued" && !previous;
    if (!first && (order.status !== "confirmed" || !renewalDue(order.tenant.termEnd, now)))
      throw new Error("No renewal is due yet.");
    // The operator records the gross amount actually received against the official
    // invoice (taxes and negotiated terms may differ from the indicative quote).
    const { start, end } = nextAnnualTerm(now, order.tenant.termEnd, first);
    const receipt = await tx.bankTransferReceipt.create({ data: {
      orderId: order.id, invoiceReference: reference, amountMinor: input.amountMinor,
      currency: order.currency, paidAt: input.paidAt, termStart: start, termEnd: end,
    }});
    await tx.lockscreenOrder.update({ where: { id: order.id }, data: { status: "confirmed" } });
    await tx.lockscreenTenant.update({ where: { id: order.tenant.id }, data: {
      tokenStatus: "active", termStart: first ? start : order.tenant.termStart ?? start, termEnd: end,
    }});
    if (first) await tx.lockscreenPlan.updateMany({ where: { tenantId: order.tenant.id }, data: { anchor: start } });
    return receipt;
  }, { isolationLevel: "Serializable" });
}
