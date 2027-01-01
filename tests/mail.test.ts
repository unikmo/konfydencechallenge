import {
  buildAdminAlertBodies,
  buildAdminAlertSubject,
  flushAdminNotifyForTests,
  notifyAdmin,
} from "../lib/mail/adminNotify";
import {
  enqueueMail,
  sendMail,
  setMailTransportForTests,
  setSmtpSendForTests,
  smtpConfig,
} from "../lib/mail";

describe("shared mail module", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    setMailTransportForTests(null);
    setSmtpSendForTests(null);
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

  it("retries transient SMTP errors, then succeeds on the fallback port", async () => {
    process.env.SMTP_USER = "mailer";
    process.env.SMTP_PASSWORD = "secret";
    process.env.SMTP_PORT = "465";
    process.env.SMTP_FALLBACK_PORT = "587";
    const ports: number[] = [];
    setSmtpSendForTests(async (target) => {
      ports.push(target.port);
      if (target.port === 465) {
        const error = new Error("ssl3_get_record:wrong version number") as Error & { code?: string };
        error.code = "ESOCKET";
        throw error;
      }
      expect(target.secure).toBe(false);
      expect(target.requireTLS).toBe(true);
      return { messageId: "fallback-1" };
    });

    await expect(sendMail({ to: "a@example.com", subject: "Hi", html: "<p>Hi</p>" })).resolves.toBe(true);
    expect(ports).toEqual([465, 465, 465, 465, 465, 587]);
  });

  it("retries a 421 concurrency rejection and then succeeds", async () => {
    process.env.SMTP_USER = "mailer";
    process.env.SMTP_PASSWORD = "secret";
    process.env.SMTP_PORT = "465";
    let calls = 0;
    setSmtpSendForTests(async () => {
      calls += 1;
      if (calls === 1) {
        const error = new Error("Too many concurrent SMTP connections from this IP address; please try again later.") as Error & {
          responseCode?: number;
        };
        error.responseCode = 421;
        throw error;
      }
      return { messageId: "retry-421" };
    });

    await expect(sendMail({ to: "a@example.com", subject: "Hi", html: "<p>Hi</p>" })).resolves.toBe(true);
    expect(calls).toBe(2);
  });

  it("serializes sends so two messages are never in flight together", async () => {
    process.env.SMTP_USER = "mailer";
    process.env.SMTP_PASSWORD = "secret";
    let inFlight = 0;
    let maxInFlight = 0;
    const order: string[] = [];
    setSmtpSendForTests(async (_target, input) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      order.push(input.subject);
      await new Promise((resolve) => setTimeout(resolve, 30));
      inFlight -= 1;
      return { messageId: input.subject };
    });

    const first = sendMail({ to: "a@example.com", subject: "one", html: "<p>1</p>" });
    const second = sendMail({ to: "b@example.com", subject: "two", html: "<p>2</p>" });
    enqueueMail({ to: "c@example.com", subject: "three", html: "<p>3</p>" });
    await Promise.all([first, second]);
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(maxInFlight).toBe(1);
    expect(order).toEqual(["one", "two", "three"]);
  });
});
