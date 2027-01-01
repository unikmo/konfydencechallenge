import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/auth/session";
import { resendVerifyCode, submitVerifyCode } from "./actions";
import type { UiLang } from "@/lib/challenge/uiStrings";

export const metadata: Metadata = {
  title: { absolute: "Confirm email | Konfydence" },
  description: "Confirm your Konfydence email with a one-time code or link.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const COPY = {
  en: {
    back: "← Konfydence",
    kicker: "Email verification",
    heading: "Confirm your email.",
    body: (email: string) => `Enter the 6-digit code sent to ${email || "your inbox"}. You can also tap the link in that email.`,
    label: "6-digit code",
    submit: "Confirm email",
    resend: "Send a new code",
    sent: "A new code is on its way.",
    errors: {
      code: "That code didn't match. Check the latest email and try again.",
      expired: "That code has expired. Ask for a new one.",
      attempts: "Too many tries on that code. Ask for a new one.",
      throttled: "Too many attempts. Wait a few minutes and try again.",
    } as Record<string, string>,
  },
  de: {
    back: "← Konfydence",
    kicker: "E-Mail-Bestätigung",
    heading: "Bestätige deine E-Mail.",
    body: (email: string) => `Gib den 6-stelligen Code ein, den wir an ${email || "dein Postfach"} geschickt haben. Du kannst auch den Link in der E-Mail nutzen.`,
    label: "6-stelliger Code",
    submit: "E-Mail bestätigen",
    resend: "Neuen Code schicken",
    sent: "Ein neuer Code ist unterwegs.",
    errors: {
      code: "Der Code hat nicht gestimmt. Prüf die letzte E-Mail und versuch es erneut.",
      expired: "Der Code ist abgelaufen. Fordere einen neuen an.",
      attempts: "Zu viele Versuche mit diesem Code. Fordere einen neuen an.",
      throttled: "Zu viele Versuche. Warte ein paar Minuten und versuch es erneut.",
    } as Record<string, string>,
  },
};

type SP = { email?: string; next?: string; error?: string; sent?: string; lang?: string };

export default async function VerifyEmailPage(props: { searchParams: Promise<SP> }) {
  const sp = await props.searchParams;
  const lang: UiLang = sp.lang === "de" ? "de" : "en";
  const next = sp.next?.startsWith("/") ? sp.next : "/account";
  if (await getAccount()) redirect(next);

  const t = COPY[lang];
  const email = sp.email ?? "";
  const error = sp.error ? t.errors[sp.error] : null;

  return (
    <main className="kg-state">
      <section className="kg-state-card">
        <Link className="kf-back" href="/">{t.back}</Link>
        <p className="k-kicker" style={{ marginTop: 22 }}>{t.kicker}</p>
        <h1>{t.heading}</h1>
        <p>{t.body(email)}</p>
        {sp.sent ? <p className="kf-reason">{t.sent}</p> : null}
        {error ? <p className="kf-error" role="alert">{error}</p> : null}
        <form action={submitVerifyCode} className="kf-form">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="lang" value={lang} />
          <label htmlFor="code">{t.label}</label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={7}
            required
            placeholder="123456"
            className="kf-code-input"
          />
          <button type="submit" className="k-button">{t.submit}</button>
        </form>
        <form action={resendVerifyCode} className="kf-resend">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className="kf-link-button">{t.resend}</button>
        </form>
      </section>
      <style>{`
        .kf-back{color:var(--k-muted);font-size:13px;font-weight:600;text-decoration:none}
        .kf-back:hover{color:var(--k-gold)}
        .kf-error{padding:12px 14px;border-radius:12px;background:#fbeee9;color:#9f2f25;border:1px solid #ecccc4;font-size:13px;line-height:1.5}
        .kf-reason{padding:12px 14px;border-radius:12px;background:#f3efe4;color:#5a5344;border:1px solid #e4dcc9;font-size:13px;line-height:1.55}
        .kf-form{display:grid;gap:12px}
        .kf-form label{font-weight:650;color:var(--k-ink);font-size:13px}
        .kf-form input[name=code]{width:100%;box-sizing:border-box;border:1px solid var(--k-line);border-radius:12px;padding:13px 14px;font:inherit;color:var(--k-ink);background:var(--k-paper)}
        .kf-code-input{letter-spacing:.4em;font-size:18px;text-align:center}
        .kf-form .k-button{margin-top:4px}
        .kf-resend{margin:14px 0 0}
        .kf-link-button{background:none;border:none;padding:0;color:var(--k-muted);font:inherit;font-size:13px;font-weight:600;text-decoration:underline;cursor:pointer}
      `}</style>
    </main>
  );
}
