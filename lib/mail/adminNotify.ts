import { escapeHtml, htmlToText, sendMail } from "./index";

export type AdminEventType =
  | "Registration"
  | "Contact"
  | "Lead"
  | "Pilot"
  | "Quote"
  | "Report"
  | "Checkout";

export type AdminNotifyInput = {
  eventType: AdminEventType | string;
  userName: string;
  userEmail: string;
  details: Record<string, string | number | null | undefined>;
  actionTaken: string;
};

const pending: Promise<void>[] = [];

function clip(value: string, max: number): string {
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, max);
}

export function buildAdminAlertSubject(eventType: string, userName: string, userEmail: string): string {
  const type = clip(eventType || "Event", 40) || "Event";
  const name = clip(userName || "Unknown", 80) || "Unknown";
  const email = clip(userEmail || "unknown", 254) || "unknown";
  return `[Konfydence] New ${type}: ${name} (${email})`;
}

export function berlinTimestamps(now: Date = new Date()): { iso: string; berlin: string } {
  const iso = now.toISOString();
  const berlin = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "short",
  }).format(now);
  return { iso, berlin };
}

export function buildAdminAlertBodies(input: AdminNotifyInput, now: Date = new Date()): { html: string; text: string } {
  const { iso, berlin } = berlinTimestamps(now);
  const rows: Array<[string, string]> = [
    ["Timestamp (ISO)", iso],
    ["Timestamp (Europe/Berlin)", berlin],
    ["Name", input.userName || "Unknown"],
    ["Email", input.userEmail || "unknown"],
    ["Event", String(input.eventType)],
    ...Object.entries(input.details)
      .filter(([, value]) => value !== undefined && value !== null && String(value).length > 0)
      .map(([key, value]) => [key, String(value)] as [string, string]),
    ["Action taken", input.actionTaken],
  ];

  const htmlRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0;vertical-align:top;"><strong>${escapeHtml(label)}</strong></td><td style="padding:4px 0;">${escapeHtml(value).replace(/\n/g, "<br/>")}</td></tr>`,
    )
    .join("");

  const html = `<div style="font-family:Georgia,'Times New Roman',serif;color:#111417;max-width:560px;">
    <p style="font-size:18px;">New ${escapeHtml(String(input.eventType))}</p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">${htmlRows}</table>
  </div>`;

  const text = rows.map(([label, value]) => `${label}: ${value}`).join("\n");
  return { html, text: text || htmlToText(html) };
}

async function sendAdminAlert(input: AdminNotifyInput): Promise<void> {
  const to = process.env.ADMIN_NOTIFY_EMAIL?.trim() || process.env.CONTACT_TO_EMAIL?.trim() || "";
  if (!to) {
    console.error(JSON.stringify({ event: "admin_notify_skipped", reason: "ADMIN_NOTIFY_EMAIL_missing", eventType: input.eventType }));
    return;
  }
  const subject = buildAdminAlertSubject(String(input.eventType), input.userName, input.userEmail);
  const { html, text } = buildAdminAlertBodies(input);
  const ok = await sendMail({ to, subject, html, text, tags: ["admin", "notify"] });
  if (!ok) {
    console.error(JSON.stringify({ event: "admin_notify_failed", eventType: input.eventType }));
  }
}

/** Fire-and-forget. Never throws to the caller and never delays the user response. */
export function notifyAdmin(input: AdminNotifyInput): void {
  const task = sendAdminAlert(input).catch((error) => {
    const message = error instanceof Error ? error.message : "unknown";
    console.error(JSON.stringify({ event: "admin_notify_failed", eventType: input.eventType, message }));
  });
  pending.push(task);
  void task.finally(() => {
    const index = pending.indexOf(task);
    if (index >= 0) pending.splice(index, 1);
  });
}

export async function flushAdminNotifyForTests(): Promise<void> {
  await Promise.all(pending);
}
