import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import { sendMail } from "@/lib/mail";
import { notifyAdmin, type AdminEventType } from "@/lib/mail/adminNotify";

export const runtime = "nodejs";

// Contact-form and institutional quote inquiries are stored in PostgreSQL
// first. Admin notification is fire-and-forget after the write. A mail
// failure must not drop an inquiry that was already persisted.
const emailPattern = /^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/;

function eventTypeForTopic(topic: string): AdminEventType {
  if (topic.includes("report")) return "Report";
  if (topic.startsWith("institution-") || topic.startsWith("lockscreens-") || topic.includes("quote")) return "Quote";
  if (topic === "travel-check-in" || topic === "schools-teams" || topic === "organization") return "Lead";
  return "Contact";
}

async function persistInquiry(payload: {
  name: string;
  email: string;
  organization: string;
  seatCount?: string;
  message: string;
  topic: string;
}): Promise<string | null> {
  try {
    const row = await prisma.contactInquiry.create({
      data: {
        name: payload.name,
        email: payload.email,
        organization: payload.organization === "Not provided" ? null : payload.organization,
        seatCount: payload.seatCount ?? null,
        message: payload.message,
        topic: payload.topic,
      },
    });
    return row.id;
  } catch (error) {
    console.error("contact-inquiry-persist-failed", error);
    return null;
  }
}

async function markSmtpStatus(id: string, smtpStatus: "sent" | "not-configured" | "failed") {
  try {
    await prisma.contactInquiry.update({ where: { id }, data: { smtpStatus } });
  } catch (error) {
    console.error("contact-inquiry-smtp-status-failed", error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { allowed } = rateLimit(`contact:${getClientIp(request)}`, 5, 10 * 60_000);
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests, please try again later." }, { status: 429 });
    }

    const body = await request.json();
    const { name, email, organization, seatCount, message, topic, consent } = body;

    if (!name || !email || (!organization && topic !== "travel-check-in") || !message || consent !== true) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    if (typeof email !== "string" || !emailPattern.test(email.trim())) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const payload = {
      name: String(name).slice(0, 100),
      email: email.trim().slice(0, 254),
      organization: String(organization || "Not provided").slice(0, 200),
      seatCount: seatCount ? String(seatCount).slice(0, 20) : undefined,
      message: String(message).slice(0, 5000),
      topic: typeof topic === "string" ? topic.slice(0, 80) : "general",
    };

    const inquiryId = await persistInquiry(payload);
    if (!inquiryId) {
      return NextResponse.json(
        { error: "Your message could not be saved. Please try again." },
        { status: 500 }
      );
    }

    notifyAdmin({
      eventType: eventTypeForTopic(payload.topic),
      userName: payload.name,
      userEmail: payload.email,
      details: {
        topic: payload.topic,
        organization: payload.organization,
        seatCount: payload.seatCount,
        message: payload.message,
      },
      actionTaken: `Stored in DB as ContactInquiry #${inquiryId}`,
    });

    void sendMail({
      to: payload.email,
      subject: "We received your Konfydence message",
      html: `<p>Thanks. We have your message and will reply by email.</p>`,
      text: "Thanks. We have your message and will reply by email.",
      tags: ["contact", "ack"],
    }).then((ok) => markSmtpStatus(inquiryId, ok ? "sent" : "failed")).catch(() => {
      console.error(JSON.stringify({ event: "contact_ack_failed", inquiryId }));
      void markSmtpStatus(inquiryId, "failed");
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Contact form error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
