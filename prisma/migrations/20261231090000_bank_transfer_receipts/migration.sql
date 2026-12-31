CREATE TABLE "BankTransferReceipt" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "invoiceReference" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "termStart" TIMESTAMP(3) NOT NULL,
    "termEnd" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BankTransferReceipt_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BankTransferReceipt_invoiceReference_key" ON "BankTransferReceipt"("invoiceReference");
CREATE INDEX "BankTransferReceipt_orderId_createdAt_idx" ON "BankTransferReceipt"("orderId", "createdAt");
ALTER TABLE "BankTransferReceipt" ADD CONSTRAINT "BankTransferReceipt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "LockscreenOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
