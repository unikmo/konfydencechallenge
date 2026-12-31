import nodemailer from "nodemailer";

// Uses the same existing Host Europe SMTP credentials as institutional contact.
export async function sendInstitutionalOrderEmail(input: { to: string; subject: string; html: string }) {
  const host = process.env.CONTACT_SMTP_HOST?.trim();
  const user = process.env.CONTACT_SMTP_USER?.trim();
  const pass = process.env.CONTACT_SMTP_PASSWORD?.replace(/\s/g, "");
  if (!host || !user || !pass) { console.error("institutional_order_smtp_not_configured"); return false; }
  try {
    const transport = nodemailer.createTransport({host, port:465, secure:true, auth:{user,pass},
      connectionTimeout:10000, greetingTimeout:10000, socketTimeout:15000, disableFileAccess:true, disableUrlAccess:true});
    const result = await transport.sendMail({ from: { name:"Konfydence",address:user }, to:input.to,
      subject:input.subject.replace(/[\r\n]/g," "), html:input.html });
    return Boolean(result.accepted?.length && !result.rejected?.length);
  } catch {
    console.error("institutional_order_smtp_failed");
    return false;
  }
}
