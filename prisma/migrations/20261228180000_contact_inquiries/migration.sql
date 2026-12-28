-- Persist public contact-form and institutional quote inquiries independently
-- of SMTP delivery. Idempotent so deploy can re-run safely.

CREATE TABLE IF NOT EXISTS "ContactInquiry" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "organization" TEXT,
  "seatCount" TEXT,
  "message" TEXT NOT NULL,
  "topic" TEXT NOT NULL DEFAULT 'general',
  "smtpStatus" TEXT NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContactInquiry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ContactInquiry_email_idx" ON "ContactInquiry"("email");
CREATE INDEX IF NOT EXISTS "ContactInquiry_topic_idx" ON "ContactInquiry"("topic");
CREATE INDEX IF NOT EXISTS "ContactInquiry_createdAt_idx" ON "ContactInquiry"("createdAt");
