jest.mock("../lib/prisma", () => ({ prisma: { $transaction: jest.fn() } }));
import { nextAnnualTerm, renewalDue, recordBankTransfer } from "../lib/lockscreens/bankTransfer";
import { prisma } from "../lib/prisma";
describe("annual institutional bank-transfer licence", () => {
  const now = new Date("2026-12-31T12:00:00Z");
  test("first term begins at confirmed payment, not quote date", () => {
    const term = nextAnnualTerm(now, new Date("2027-01-05T00:00:00Z"), true);
    expect(term.start).toEqual(now);
    expect(term.end.toISOString()).toBe("2027-12-31T12:00:00.000Z");
  });
  test("early renewal keeps remaining paid term", () => {
    const term = nextAnnualTerm(now, new Date("2027-01-15T00:00:00Z"), false);
    expect(term.start.toISOString()).toBe("2027-01-15T00:00:00.000Z");
    expect(term.end.toISOString()).toBe("2028-01-15T00:00:00.000Z");
  });
  test("clamps leap-day annual end; only due terms are renewable", () => {
    expect(nextAnnualTerm(new Date("2028-02-29T00:00:00Z"), null, true).end.toISOString()).toBe("2029-02-28T00:00:00.000Z");
    expect(renewalDue(new Date("2027-02-12"), now)).toBe(true);
    expect(renewalDue(new Date("2027-05-01"), now)).toBe(false);
  });
  const input = {orderId:"order-1",invoiceReference:"PH-100",amountMinor:10000,paidAt:new Date("2026-01-01"),confirmed:true};
  test("rejects unverified payment without a database write", async () => {
    await expect(recordBankTransfer({...input,confirmed:false})).rejects.toThrow("Verify");
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  test("verified payment activates a pending annual licence atomically, repeats do not extend it", async () => {
    const receipt = {orderId:input.orderId,amountMinor:input.amountMinor,invoiceReference:input.invoiceReference};
    const tx = {
      lockscreenOrder:{findUnique:jest.fn().mockResolvedValue({id:input.orderId,status:"quote_issued",currency:"USD",tenant:{id:"t1",kind:"school",termEnd:null}}),update:jest.fn()},
      bankTransferReceipt:{findUnique:jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(receipt),findFirst:jest.fn().mockResolvedValue(null),create:jest.fn().mockResolvedValue(receipt)},
      lockscreenTenant:{update:jest.fn()},lockscreenPlan:{updateMany:jest.fn()},
    };
    (prisma.$transaction as jest.Mock).mockImplementation(fn => fn(tx));
    await expect(recordBankTransfer(input)).resolves.toEqual(receipt);
    expect(tx.lockscreenTenant.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({tokenStatus:"active"})}));
    await expect(recordBankTransfer(input)).resolves.toEqual(receipt);
    expect(tx.bankTransferReceipt.create).toHaveBeenCalledTimes(1);
    expect(tx.lockscreenTenant.update).toHaveBeenCalledTimes(1);
  });
});
