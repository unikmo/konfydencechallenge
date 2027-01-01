-- Email verification before account activation.
-- Idempotent so deploy can re-run safely.
-- Existing accounts are grandfathered as verified so nobody is locked out.

CREATE TABLE IF NOT EXISTS "EmailVerification" (
  "id"            TEXT NOT NULL,
  "accountId"     TEXT NOT NULL,
  "email"         TEXT NOT NULL,
  "codeHash"      TEXT NOT NULL,
  "linkTokenHash" TEXT NOT NULL,
  "ipHash"        TEXT,
  "expiresAt"     TIMESTAMP(3) NOT NULL,
  "attempts"      INTEGER NOT NULL DEFAULT 0,
  "consumedAt"    TIMESTAMP(3),
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmailVerification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "EmailVerification_linkTokenHash_key" ON "EmailVerification"("linkTokenHash");
CREATE INDEX IF NOT EXISTS "EmailVerification_accountId_idx" ON "EmailVerification"("accountId");
CREATE INDEX IF NOT EXISTS "EmailVerification_email_idx" ON "EmailVerification"("email");
CREATE INDEX IF NOT EXISTS "EmailVerification_expiresAt_idx" ON "EmailVerification"("expiresAt");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'EmailVerification_accountId_fkey') THEN
    ALTER TABLE "EmailVerification"
      ADD CONSTRAINT "EmailVerification_accountId_fkey"
      FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

UPDATE "Account"
SET "emailVerifiedAt" = COALESCE("emailVerifiedAt", "createdAt", CURRENT_TIMESTAMP)
WHERE "emailVerifiedAt" IS NULL;
