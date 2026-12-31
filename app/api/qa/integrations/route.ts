import nodemailer from "nodemailer";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyGitHubActionsOidc } from "@/lib/githubActionsOidc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type IntegrationState = "ok" | "failed" | "not_configured" | "not_applicable";

type Result = {
  state: IntegrationState;
  status?: number;
  detail?: string;
};

async function checkDatabase(): Promise<Result> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { state: "ok" };
  } catch {
    return { state: "failed", detail: "database_query_failed" };
  }
}

async function checkCrmWrite(): Promise<Result> {
  const token = randomUUID().replaceAll("-", "");
  const orgId = `qa-org-${token}`;
  const slug = `qa-live-${token}`;
  try {
    await prisma.comasyOrganization.create({
      data: {
        id: orgId,
        name: "QA Live Acceptance",
        slug,
        source: "independent-qa",
        persona: "QA",
        stage: "TARGET_ACCOUNT",
        customerHealth: "TEST",
        isDemo: true,
      },
    });
    const lead = await prisma.comasyLead.create({
      data: {
        organizationId: orgId,
        firstName: "QA",
        lastName: "Agent",
        workEmail: "qa-live-acceptance@invalid.example",
        organizationName: "QA Live Acceptance",
        role: "Independent QA",
        organizationSize: "test",
        primaryObjective: "production acceptance",
        source: "independent-qa",
        landingPage: "/comasy/pilot",
        status: "QA_PROBE",
      },
    });
    const activity = await prisma.comasyActivity.create({
      data: {
        organizationId: orgId,
        type: "qa_lead_probe",
        source: "independent-qa",
        page: "/comasy/pilot",
        persona: "QA",
      },
    });
    const persisted = await prisma.comasyLead.count({ where: { id: lead.id, organizationId: orgId } });
    await prisma.comasyActivity.deleteMany({ where: { id: activity.id } });
    await prisma.comasyLead.deleteMany({ where: { id: lead.id } });
    await prisma.comasyOrganization.deleteMany({ where: { id: orgId } });
    return persisted === 1 ? { state: "ok", detail: "synthetic_lead_persisted_and_cleaned" } : { state: "failed", detail: "synthetic_lead_not_persisted" };
  } catch {
    await prisma.comasyActivity.deleteMany({ where: { organizationId: orgId } }).catch(() => undefined);
    await prisma.comasyLead.deleteMany({ where: { organizationId: orgId } }).catch(() => undefined);
    await prisma.comasyOrganization.deleteMany({ where: { id: orgId } }).catch(() => undefined);
    return { state: "failed", detail: "crm_write_probe_failed" };
  }
}

// The live contact form uses the existing Host Europe SMTP configuration.
async function checkEmail(): Promise<Result> {
  const host = process.env.CONTACT_SMTP_HOST?.trim();
  const user = process.env.CONTACT_SMTP_USER?.trim();
  const pass = process.env.CONTACT_SMTP_PASSWORD?.replace(/\s/g, "");
  if (!host || !user || !pass) return { state: "not_configured", detail: "contact_smtp_configuration_missing" };
  try {
    const transport = nodemailer.createTransport({ host, port: 465, secure: true,
      auth: { user, pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    await transport.verify();
    return { state: "ok", detail: "contact_smtp_authenticated_no_test_mail_sent" };
  } catch {
    return { state: "failed", detail: "contact_smtp_verification_failed" };
  }
}

// Synthetic quote persistence verifies the actual institutional intake without contacting anyone.
async function checkInvoiceIntake(): Promise<Result> {
  const token = randomUUID();
  let id: string | null = null;
  try {
    const row = await prisma.contactInquiry.create({ data: {
      name: "QA internal probe", email: "qa-invoice@invalid.example", organization: "QA synthetic",
      seatCount: "25", topic: "institution-workplace", message: `Synthetic quote probe ${token}`,
    }});
    id = row.id;
    const verified = await prisma.contactInquiry.findUnique({ where: { id } });
    return verified?.message.includes(token) ? { state: "ok", detail: "institutional_quote_persisted_no_invoice_or_payment" } : { state: "failed", detail: "quote_not_persisted" };
  } catch {
    return { state: "failed", detail: "quote_write_failed" };
  } finally {
    if (id) await prisma.contactInquiry.delete({ where: { id } });
  }
}

export async function POST(request: NextRequest) {
  try {
    await verifyGitHubActionsOidc(request.headers.get("authorization"), {
      allowedEvents: ["push", "schedule", "workflow_dispatch"],
    });
  } catch (error) {
    const reason = error instanceof Error && error.message.startsWith("github_oidc_")
      ? error.message
      : "github_oidc_verification_failed";
    return NextResponse.json({ error: "unauthorized", reason }, { status: 401 });
  }

  const [database, crm, email, commerceInvoice] = await Promise.all([
    checkDatabase(),
    checkCrmWrite(),
    checkEmail(),
    checkInvoiceIntake(),
  ]);

  const analytics: Result = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
    ? { state: "ok" }
    : { state: "not_configured" };

  const cms: Result = { state: "not_applicable", detail: "No production CMS connector is used by this application" };
  const required = [database, crm, email, analytics, commerceInvoice];

  return NextResponse.json(
    {
      ok: required.every((item) => item.state === "ok"),
      integrations: { database, crm, email, analytics, commerceInvoice, commerceStripe: { state: "not_applicable", detail: "New orders use annual invoice and bank transfer; legacy records retained" }, cms },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
