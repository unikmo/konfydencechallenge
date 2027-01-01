/**
 * Server-only transactional mail. SMTP is the default transport.
 * Optional MAIL_TRANSPORT=resend|mailgun. Never import this from client code.
 */

import nodemailer from "nodemailer";

export type MailTransportName = "smtp" | "resend" | "mailgun";

export type SendMailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  tags?: string[];
};

export type MailSendResult = { ok: true } | { ok: false; reason: string };

type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};

const DEFAULT_SMTP_HOST = "mail.konfydence.com";
const DEFAULT_SMTP_PORT = 465;
const DEFAULT_MAIL_FROM = "Konfydence <noreply@konfydence.com>";

let testTransport: ((input: SendMailInput & { from: string; text: string }) => Promise<boolean>) | null = null;

export function setMailTransportForTests(
  transport: ((input: SendMailInput & { from: string; text: string }) => Promise<boolean>) | null,
): void {
  testTransport = transport;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function mailTransportName(): MailTransportName {
  const raw = (process.env.MAIL_TRANSPORT || "smtp").trim().toLowerCase();
  if (raw === "resend" || raw === "mailgun") return raw;
  return "smtp";
}

function envFirst(...keys: string[]): string {
  for (const key of keys) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  return "";
}

export function smtpConfig(): SmtpConfig {
  const portRaw = envFirst("SMTP_PORT", "CONTACT_SMTP_PORT");
  const port = portRaw ? Number(portRaw) : DEFAULT_SMTP_PORT;
  const safePort = Number.isFinite(port) && port > 0 ? port : DEFAULT_SMTP_PORT;
  return {
    host: envFirst("SMTP_HOST", "CONTACT_SMTP_HOST") || DEFAULT_SMTP_HOST,
    port: safePort,
    secure: safePort === 465,
    user: envFirst("SMTP_USER", "CONTACT_SMTP_USER"),
    pass: (process.env.SMTP_PASSWORD || process.env.CONTACT_SMTP_PASSWORD || "").replace(/\s/g, ""),
    from: envFirst("MAIL_FROM", "CONTACT_FROM_EMAIL") || DEFAULT_MAIL_FROM,
  };
}

function logMailError(reason: string, extra?: Record<string, unknown>): void {
  console.error(JSON.stringify({ event: "mail_send_failed", reason, ...extra }));
}

async function sendViaSmtp(input: SendMailInput & { from: string; text: string }): Promise<MailSendResult> {
  const cfg = smtpConfig();
  if (!cfg.user || !cfg.pass) {
    logMailError("smtp_credentials_missing");
    return { ok: false, reason: "smtp_credentials_missing" };
  }
  try {
    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    const result = await transport.sendMail({
      from: input.from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    });
    if (!result.accepted?.length || result.rejected?.length) {
      logMailError("smtp_not_accepted");
      return { ok: false, reason: "smtp_not_accepted" };
    }
    return { ok: true };
  } catch (error) {
    const code = (error as { code?: unknown })?.code;
    logMailError("smtp_error", { code: typeof code === "string" ? code : "UNKNOWN" });
    return { ok: false, reason: "smtp_error" };
  }
}

async function sendViaResend(input: SendMailInput & { from: string; text: string }): Promise<MailSendResult> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    logMailError("resend_key_missing");
    return { ok: false, reason: "resend_key_missing" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: input.from,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      }),
    });
    if (!res.ok) {
      logMailError("resend_rejected", { status: res.status });
      return { ok: false, reason: "resend_rejected" };
    }
    return { ok: true };
  } catch {
    logMailError("resend_network");
    return { ok: false, reason: "resend_network" };
  }
}

async function sendViaMailgun(input: SendMailInput & { from: string; text: string }): Promise<MailSendResult> {
  const key = process.env.MAILGUN_API_KEY?.trim();
  const domain = process.env.MAILGUN_DOMAIN?.trim();
  const base = (process.env.MAILGUN_API_BASE?.trim() || "https://api.mailgun.net").replace(/\/$/, "");
  if (!key || !domain) {
    logMailError("mailgun_config_missing");
    return { ok: false, reason: "mailgun_config_missing" };
  }
  try {
    const body = new URLSearchParams();
    body.set("from", input.from);
    body.set("to", input.to);
    body.set("subject", input.subject);
    body.set("html", input.html);
    body.set("text", input.text);
    if (input.replyTo) body.set("h:Reply-To", input.replyTo);
    const res = await fetch(`${base}/v3/${encodeURIComponent(domain)}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`api:${key}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!res.ok) {
      logMailError("mailgun_rejected", { status: res.status });
      return { ok: false, reason: "mailgun_rejected" };
    }
    return { ok: true };
  } catch {
    logMailError("mailgun_network");
    return { ok: false, reason: "mailgun_network" };
  }
}

export async function sendMail(input: SendMailInput): Promise<boolean> {
  const from = smtpConfig().from;
  const text = input.text?.trim() || htmlToText(input.html);
  const payload = { ...input, from, text };

  if (testTransport) {
    try {
      return await testTransport(payload);
    } catch {
      logMailError("test_transport_error");
      return false;
    }
  }

  const transport = mailTransportName();
  const result =
    transport === "resend"
      ? await sendViaResend(payload)
      : transport === "mailgun"
        ? await sendViaMailgun(payload)
        : await sendViaSmtp(payload);
  return result.ok;
}

/** Back-compat wrapper used by existing senders. */
export async function sendTransactionalEmail(input: SendMailInput): Promise<boolean> {
  return sendMail(input);
}
