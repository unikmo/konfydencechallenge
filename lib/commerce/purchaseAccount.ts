import type { Account } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { findOrCreateAccountWithFlag } from "@/lib/auth/account";
import { issueEmailVerification } from "@/lib/auth/emailVerification";
import { claimPlayerForAccount } from "@/lib/auth/claim";
import { normalizeEmail, isValidEmail } from "@/lib/auth/email";
import { notifyAdmin } from "@/lib/mail/adminNotify";

// Make a purchase recoverable. A Stripe checkout collects the buyer's email;
// without this the entitlement / subscription is tied only to the kf_uid
// device cookie and is lost on a cookie clear or a new device.
//
// Checkout does not prove inbox control. New accounts stay unverified until
// the buyer confirms a one-click link or 6-digit code. Paid features stay
// gated on emailVerifiedAt. Grandfathered accounts keep their verified stamp.
//
// These run from the Stripe webhook (server-authoritative, no cookie context).
// The buyer's device is signed in separately by /api/challenge/claim-purchase
// only after the account is verified.

/** Resolve or create the account for a checkout email. Null if unusable. */
export async function ensurePurchaseAccount(rawEmail: string | null | undefined): Promise<Account | null> {
  const email = normalizeEmail(rawEmail ?? "");
  if (!isValidEmail(email) || email.length > 254) return null;
  const { account, created } = await findOrCreateAccountWithFlag(email);
  if (created) {
    notifyAdmin({
      eventType: "Registration",
      userName: email.split("@")[0] || "Unknown",
      userEmail: email,
      details: { source: "checkout" },
      actionTaken: `Account ${account.id} created; verification required`,
    });
  }
  if (!account.emailVerifiedAt) {
    void issueEmailVerification(account, null, "en").catch(() => {
      console.error(JSON.stringify({ event: "purchase_verification_issue_failed", accountId: account.id }));
    });
  }
  return account;
}

/** Challenge purchase → account + consolidate the kf_uid player onto it. */
export async function linkChallengePurchase(input: {
  email?: string | null;
  kfUid?: string | null;
}): Promise<Account | null> {
  const account = await ensurePurchaseAccount(input.email);
  if (!account) return null;
  await claimPlayerForAccount(account, input.kfUid?.trim() || null);
  return account;
}

/** Home / Teen subscription → account + direct link of the tenant just created. */
export async function linkLockscreenPurchase(input: {
  email?: string | null;
  tenantId: string;
}): Promise<Account | null> {
  const account = await ensurePurchaseAccount(input.email);
  if (!account) return null;
  await prisma.lockscreenTenant.updateMany({
    where: { id: input.tenantId, accountId: null },
    data: { accountId: account.id },
  });
  return account;
}
