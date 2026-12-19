import "server-only";
import { getContent } from "@/lib/content";
import { sendEnquiryMail } from "@/lib/mail";
import { getStore } from "@/lib/store";

export type EnquiryResult = { ok: true } | { ok: false; error: string };

const recent = new Map<string, number[]>();
const LIMIT = 5; // per IP per 10 minutes
const WINDOW = 10 * 60_000;

const clip = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

/**
 * Saves a website enquiry for the admin panel and emails it to the SuperLink
 * inbox. It succeeds if either one works, so a lead is never lost.
 *
 * Shared by the Server Action (site served by Next.js) and POST /api/enquiry
 * (the static copy of the site on the FTP host).
 */
export async function processEnquiry(form: FormData, ip: string): Promise<EnquiryResult> {
  // Honeypot: a hidden field real visitors never see. Its name means nothing to
  // browser autofill or password managers, so only bots fill it in.
  if (clip(form.get("sl_trap"), 200)) {
    console.warn("[enquiry] ignored: the hidden spam-trap field was filled in.");
    return { ok: true };
  }

  const name = clip(form.get("name"), 120);
  const phone = clip(form.get("phone"), 20);
  const topic = clip(form.get("topic"), 80);
  const email = clip(form.get("email"), 160);
  if (name.length < 2) return { ok: false, error: "Please enter your name." };
  if (!/^[0-9+\s-]{8,20}$/.test(phone)) return { ok: false, error: "Please enter a valid phone number." };
  if (!topic) return { ok: false, error: "Please choose what you are interested in." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Please enter a valid email, or leave it empty." };

  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (hits.length >= LIMIT) return { ok: false, error: "Too many enquiries from this connection. Please call or WhatsApp us." };
  recent.set(ip, [...hits, now]);

  const enquiry = {
    name,
    phone,
    topic,
    email,
    company: clip(form.get("company"), 160),
    message: clip(form.get("message"), 2000),
  };

  // Both run together and both are awaited: a serverless function can be
  // frozen as soon as the action returns.
  const [saved, mailed] = await Promise.allSettled([
    getStore().addEnquiry(enquiry),
    getContent().then(({ company }) => sendEnquiryMail(enquiry, company.email)),
  ]);

  if (saved.status === "rejected") console.error("[enquiry] could not save:", saved.reason);
  if (mailed.status === "rejected") console.error("[enquiry] could not email:", mailed.reason);
  else if (mailed.value === "skipped") console.warn("[enquiry] email not sent: set SMTP_USER and SMTP_PASS (or RESEND_API_KEY).");

  const emailed = mailed.status === "fulfilled" && mailed.value === "sent";
  if (saved.status === "fulfilled" || emailed) return { ok: true };
  return { ok: false, error: "We could not send your enquiry just now." };
}

/** The visitor's IP as the host's proxy reports it. */
export function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
