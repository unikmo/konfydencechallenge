/**
 * Server-only transactional mail. SMTP is the default transport.
 * Optional MAIL_TRANSPORT=resend|mailgun. Never import this from client code.
 *
 * Host Europe limits concurrent SMTP connections per source IP. Every send is
 * serialized through one in-process queue (concurrency 1). Each message opens
 * its own connection and closes it immediately after sending.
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
  fallbackPort: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};

type SmtpTarget = {
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
};

type SmtpSendOk = { messageId?: string };

type QueuedSend = {
  payload: SendMailInput & { from: string; text: string };
  resolve: (ok: boolean) => void;
};

const DEFAULT_SMTP_HOST = "mail.konfydence.com";
const DEFAULT_SMTP_PORT = 465;
const DEFAULT_SMTP_FALLBACK_PORT = 587;
const DEFAULT_MAIL_FROM = "Konfydence <noreply@konfydence.com>";
const SMTP_ATTEMPTS = 5;
const BACKOFF_MS = [2000, 5000, 15000, 30000, 60000];
const CONNECTION_TIMEOUT_MS = 10_000;
const GREETING_TIMEOUT_MS = 10_000;
const SOCKET_TIMEOUT_MS = 20_000;

let testTransport: ((input: SendMailInput & { from: string; text: string }) => Promise<boolean>) | null = null;
let smtpSendForTests:
  | ((target: SmtpTarget, input: SendMailInput & { from: string; text: string }) => Promise<SmtpSendOk>)
  | null = null;

const queue: QueuedSend[] = [];
let pumping = false;
let inFlight = 0;

export function setMailTransportForTests(
  transport: ((input: SendMailInput & { from: string; text: string }) => Promise<boolean>) | null,
): void {
  testTransport = transport;
}

export function setSmtpSendForTests(
  sender: ((target: SmtpTarget, input: SendMailInput & { from: string; text: string }) => Promise<SmtpSendOk>) | null,
): void {
  smtpSendForTests = sender;
}

export function mailQueueDepthForTests(): number {
  return queue.length + inFlight;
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

function parsePort(raw: string, fallback: number): number {
  const port = raw ? Number(raw) : fallback;
  return Number.isFinite(port) && port > 0 ? port : fallback;
}

export function smtpConfig(): SmtpConfig {
  const port = parsePort(envFirst("SMTP_PORT", "CONTACT_SMTP_PORT"), DEFAULT_SMTP_PORT);
  const fallbackPort = parsePort(envFirst("SMTP_FALLBACK_PORT"), DEFAULT_SMTP_FALLBACK_PORT);
  return {
    host: envFirst("SMTP_HOST", "CONTACT_SMTP_HOST") || DEFAULT_SMTP_HOST,
    port,
    fallbackPort,
    secure: port === 465,
    user: envFirst("SMTP_USER", "CONTACT_SMTP_USER"),
    pass: (process.env.SMTP_PASSWORD || process.env.CONTACT_SMTP_PASSWORD || "").replace(/\s/g, ""),
    from: envFirst("MAIL_FROM", "CONTACT_FROM_EMAIL") || DEFAULT_MAIL_FROM,
  };
}

function logMailError(reason: string, extra?: Record<string, unknown>): void {
  console.error(JSON.stringify({ event: "mail_send_failed", reason, ...extra }));
}

function logMailSuccess(extra: Record<string, unknown>): void {
  console.info(JSON.stringify({ event: "mail_send_ok", ...extra }));
}

function errorCode(error: unknown): string {
  const code = (error as { code?: unknown })?.code;
  return typeof code === "string" ? code : "";
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error ?? "");
}

function responseCode(error: unknown): number | null {
  const code = (error as { responseCode?: unknown })?.responseCode;
  return typeof code === "number" ? code : null;
}

export function isTransientSmtpError(error: unknown): boolean {
  const code = errorCode(error).toUpperCase();
  if (["ESOCKET", "ECONNECTION", "ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "EPIPE"].includes(code)) {
    return true;
  }
  if (responseCode(error) === 421) return true;
  const message = errorMessage(error).toLowerCase();
  const response = String((error as { response?: unknown })?.response ?? "").toLowerCase();
  return (
    message.includes("wrong version number") ||
    message.includes("421") ||
    message.includes("too many concurrent smtp") ||
    response.includes("421") ||
    response.includes("too many concurrent smtp") ||
    code.startsWith("ERR_SSL") ||
    code.startsWith("ERR_TLS")
  );
}

function retryDelayMs(failedAttemptIndex: number): number {
  if (process.env.NODE_ENV === "test") return 0;
  const base = BACKOFF_MS[Math.min(failedAttemptIndex, BACKOFF_MS.length - 1)] ?? 2000;
  const jitter = 0.8 + Math.random() * 0.4;
  return Math.round(base * jitter);
}

async function sleep(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function primaryTarget(cfg: SmtpConfig): SmtpTarget {
  return {
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    requireTLS: cfg.port !== 465,
  };
}

function fallbackTarget(cfg: SmtpConfig): SmtpTarget {
  return {
    host: cfg.host,
    port: cfg.fallbackPort,
    secure: false,
    requireTLS: true,
  };
}

async function sendOnceSmtp(
  cfg: SmtpConfig,
  target: SmtpTarget,
  input: SendMailInput & { from: string; text: string },
): Promise<SmtpSendOk> {
  if (smtpSendForTests) return smtpSendForTests(target, input);

  const transport = nodemailer.createTransport({
    host: target.host,
    port: target.port,
    secure: target.secure,
    requireTLS: target.requireTLS,
    pool: false,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: CONNECTION_TIMEOUT_MS,
    greetingTimeout: GREETING_TIMEOUT_MS,
    socketTimeout: SOCKET_TIMEOUT_MS,
    tls: { servername: target.host },
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  try {
    const result = await transport.sendMail({
      from: input.from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    });
    if (!result.accepted?.length || result.rejected?.length) {
      const rejected = new Error("smtp_not_accepted") as Error & { code?: string };
      rejected.code = "EENVELOPE";
      throw rejected;
    }
    return { messageId: result.messageId };
  } finally {
    transport.close();
  }
}

async function sendWithRetries(
  cfg: SmtpConfig,
  target: SmtpTarget,
  input: SendMailInput & { from: string; text: string },
  startAttempt: number,
): Promise<{ ok: true; attempt: number; messageId?: string } | { ok: false; lastError: unknown; attempts: number }> {
  let lastError: unknown;
  for (let i = 0; i < SMTP_ATTEMPTS; i++) {
    const attempt = startAttempt + i;
    try {
      const result = await sendOnceSmtp(cfg, target, input);
      return { ok: true, attempt, messageId: result.messageId };
    } catch (error) {
      lastError = error;
      if (!isTransientSmtpError(error) || i === SMTP_ATTEMPTS - 1) {
        return { ok: false, lastError, attempts: i + 1 };
      }
      await sleep(retryDelayMs(i));
    }
  }
  return { ok: false, lastError, attempts: SMTP_ATTEMPTS };
}

async function sendViaSmtp(input: SendMailInput & { from: string; text: string }): Promise<MailSendResult> {
  const cfg = smtpConfig();
  if (!cfg.user || !cfg.pass) {
    logMailError("smtp_credentials_missing");
    return { ok: false, reason: "smtp_credentials_missing" };
  }

  const primary = await sendWithRetries(cfg, primaryTarget(cfg), input, 1);
  if (primary.ok) {
    logMailSuccess({
      port: cfg.port,
      attempt: primary.attempt,
      messageId: primary.messageId || null,
    });
    return { ok: true };
  }

  if (!isTransientSmtpError(primary.lastError) || cfg.fallbackPort === cfg.port) {
    logMailError("smtp_error", { code: errorCode(primary.lastError) || "UNKNOWN", port: cfg.port });
    return { ok: false, reason: "smtp_error" };
  }

  await sleep(retryDelayMs(SMTP_ATTEMPTS - 1));
  const fallback = await sendWithRetries(cfg, fallbackTarget(cfg), input, SMTP_ATTEMPTS + 1);
  if (fallback.ok) {
    logMailSuccess({
      port: cfg.fallbackPort,
      attempt: fallback.attempt,
      messageId: fallback.messageId || null,
    });
    return { ok: true };
  }

  logMailError("smtp_error", {
    code: errorCode(fallback.lastError) || errorCode(primary.lastError) || "UNKNOWN",
    port: cfg.fallbackPort,
  });
  return { ok: false, reason: "smtp_error" };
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
    const body = (await res.json().catch(() => ({}))) as { id?: string };
    logMailSuccess({ port: 443, attempt: 1, messageId: body.id || null });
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
    const payload = (await res.json().catch(() => ({}))) as { id?: string };
    logMailSuccess({ port: 443, attempt: 1, messageId: payload.id || null });
    return { ok: true };
  } catch {
    logMailError("mailgun_network");
    return { ok: false, reason: "mailgun_network" };
  }
}

async function deliver(payload: SendMailInput & { from: string; text: string }): Promise<boolean> {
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

async function pumpQueue(): Promise<void> {
  if (pumping) return;
  pumping = true;
  try {
    while (queue.length) {
      const item = queue.shift();
      if (!item) break;
      inFlight = 1;
      try {
        item.resolve(await deliver(item.payload));
      } catch {
        logMailError("queue_delivery_error");
        item.resolve(false);
      } finally {
        inFlight = 0;
      }
    }
  } finally {
    pumping = false;
    if (queue.length) void pumpQueue();
  }
}

function enqueuePayload(payload: SendMailInput & { from: string; text: string }): Promise<boolean> {
  return new Promise((resolve) => {
    queue.push({ payload, resolve });
    void pumpQueue();
  });
}

export async function sendMail(input: SendMailInput): Promise<boolean> {
  const from = smtpConfig().from;
  const text = input.text?.trim() || htmlToText(input.html);
  return enqueuePayload({ ...input, from, text });
}

/** Enqueue a send and return immediately. The queue delivers one message at a time. */
export function enqueueMail(input: SendMailInput): void {
  void sendMail(input).catch(() => {
    logMailError("enqueue_failed");
  });
}

/** Back-compat wrapper used by existing senders. */
export async function sendTransactionalEmail(input: SendMailInput): Promise<boolean> {
  return sendMail(input);
}
