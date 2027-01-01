import {
  buildAdminAlertBodies,
  buildAdminAlertSubject,
  flushAdminNotifyForTests,
  notifyAdmin,
} from "../lib/mail/adminNotify";
import { sendMail, setMailTransportForTests, smtpConfig } from "../lib/mail";

describe("shared mail module", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    setMailTransportForTests(null);
  });

  it("defaults SMTP to Host Europe mail.konfydence.com:465", () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.CONTACT_SMTP_HOST;
    delete process.env.MAIL_FROM;
    const cfg = smtpConfig();
    expect(cfg.host).toBe("mail.konfydence.com");
    expect(cfg.port).toBe(465);
    expect(cfg.secure).toBe(true);
    expect(cfg.from).toBe("Konfydence <noreply@konfydence.com>");
  });

  it("reads CONTACT_SMTP_* as fallbacks", () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASSWORD;
    process.env.CONTACT_SMTP_HOST = "smtp.example.test";
    process.env.CONTACT_SMTP_USER = "legacy-user";
    process.env.CONTACT_SMTP_PASSWORD = "legacy-pass";
    const cfg = smtpConfig();
    expect(cfg.host).toBe("smtp.example.test");
    expect(cfg.user).toBe("legacy-user");
    expect(cfg.pass).toBe("legacy-pass");
  });

  it("builds the exact admin subject format", () => {
    expect(buildAdminAlertSubject("Registration", "Ada Lovelace", "ada@example.com")).toBe(
      "[Konfydence] New Registration: Ada Lovelace (ada@example.com)",
    );
  });

  it("escapes user input in the HTML body and includes ISO + Berlin timestamps", () => {
    const { html, text } = buildAdminAlertBodies(
      {
        eventType: "Contact",
        userName: `<script>alert(1)</script>`,
        userEmail: "user@example.com",
        details: { message: `<img src=x onerror=alert(1)>` },
        actionTaken: "Stored in DB as ContactInquiry #abc",
      },
      new Date("2027-01-01T12:00:00.000Z"),
    );
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("2027-01-01T12:00:00.000Z");
    expect(html).toContain("Europe/Berlin");
    expect(text).toContain("Action taken: Stored in DB as ContactInquiry #abc");
  });

  it("does not block the caller while the mocked transport is slow", async () => {
    process.env.ADMIN_NOTIFY_EMAIL = "owner@example.test";
    let resolveSend: ((value: boolean) => void) | undefined;
    const sent: string[] = [];
    setMailTransportForTests(async (input) => {
      sent.push(input.subject);
      await new Promise<boolean>((resolve) => {
        resolveSend = resolve;
      });
      return true;
    });

    const started = Date.now();
    notifyAdmin({
      eventType: "Pilot",
      userName: "Grace Hopper",
      userEmail: "grace@example.com",
      details: { organization: "Navy" },
      actionTaken: "Stored in DB as ComasyLead #1",
    });
    expect(Date.now() - started).toBeLessThan(50);

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(sent).toEqual(["[Konfydence] New Pilot: Grace Hopper (grace@example.com)"]);
    resolveSend?.(true);
    await flushAdminNotifyForTests();
  });

  it("sends through the mocked transport", async () => {
    const calls: string[] = [];
    setMailTransportForTests(async (input) => {
      calls.push(input.to);
      return true;
    });
    await expect(sendMail({ to: "a@example.com", subject: "Hi", html: "<p>Hi</p>" })).resolves.toBe(true);
    expect(calls).toEqual(["a@example.com"]);
  });
});
