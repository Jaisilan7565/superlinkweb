"use client";

import { useState, useTransition } from "react";
import { CircleCheck, Send } from "lucide-react";
import { submitEnquiry } from "@/lib/submit-enquiry";
import { WhatsAppIcon } from "@/components/Icon";
import { buttonBase, buttonStyles } from "@/components/ui";

/** WhatsApp green with the same ink border and press shadow as the other buttons. */
const waButton = `${buttonBase} border-ink bg-[#25D366] text-white shadow-hard-sm hover:shadow-hard`;

const field =
  "mt-2 block w-full rounded-lg border-2 border-line bg-white px-4 py-3 text-[15px] text-ink shadow-sm outline-none transition-colors placeholder:text-muted/70 focus:border-navy focus:ring-2 focus:ring-navy/15";

/** Builds a WhatsApp link with the visitor's enquiry already written out. */
function whatsappLink(data: FormData, whatsappNumber: string) {
  const get = (k: string) => String(data.get(k) ?? "").trim();
  const lines = [
    "Hi SuperLink, I'd like to talk to you.",
    "",
    `Name: ${get("name")}`,
    get("company") && `Company: ${get("company")}`,
    `Phone: ${get("phone")}`,
    get("email") && `Email: ${get("email")}`,
    `Interested in: ${get("topic")}`,
    get("message") && `Message: ${get("message")}`,
  ].filter(Boolean);
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Enquiry form. Saves the enquiry for the admin panel, then offers WhatsApp as
 * a quick follow-up. If saving fails, it says so and offers WhatsApp instead,
 * so a lead is never lost.
 */
export default function EnquiryForm({ whatsappNumber, enquiryTopics }: { whatsappNumber: string; enquiryTopics: string[] }) {
  const [state, setState] = useState<{ status: "idle" | "sent" | "failed"; wa: string; error?: string }>({ status: "idle", wa: "" });
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const wa = whatsappLink(data, whatsappNumber);
    startTransition(async () => {
      try {
        const res = await submitEnquiry(data);
        setState(res.ok ? { status: "sent", wa } : { status: "failed", wa, error: res.error });
      } catch {
        setState({ status: "failed", wa, error: "We could not send your enquiry just now." });
      }
    });
  }

  if (state.status === "sent") {
    return (
      <div className="card flex min-h-[420px] flex-col items-center justify-center p-10 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-green-50 text-green"><CircleCheck className="size-8" /></span>
        <h3 className="mt-6 text-[24px] font-bold">Thank you, we have your enquiry</h3>
        <p className="mt-3 max-w-sm text-[15.5px] leading-relaxed">
          Our team will call you back soon. For a faster reply, send the same details on WhatsApp.
        </p>
        <a href={state.wa} target="_blank" rel="noopener" className={`mt-7 ${waButton}`}>
          <WhatsAppIcon className="size-5" /> Continue on WhatsApp
        </a>
        <button type="button" onClick={() => setState({ status: "idle", wa: "" })} className="mt-6 text-[14.5px] font-semibold text-navy hover:underline">
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card relative p-7 sm:p-10">
      <h2 className="text-[26px] font-bold">Send us an enquiry</h2>
      <p className="mt-2 text-[15px]">Fill in your details and we will get back to you, usually within a few hours on working days.</p>

      {state.status === "failed" && (
        <div role="alert" className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-[14.5px] text-amber-900">
          <p className="font-semibold">{state.error}</p>
          <p className="mt-1">Please send it on WhatsApp instead, so it reaches us right away.</p>
          <a href={state.wa} target="_blank" rel="noopener" className={`mt-3 ${waButton}`}>
            <WhatsAppIcon className="size-4" /> Send on WhatsApp
          </a>
        </div>
      )}

      {/* Honeypot for bots: hidden from people and screen readers */}
      <input type="text" name="sl_trap" tabIndex={-1} autoComplete="new-password" data-lpignore="true" data-1p-ignore="true" data-form-type="other" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <label className="block text-[14px] font-semibold text-ink">
          Full name <span className="text-red-600">*</span>
          <input name="name" required autoComplete="name" className={field} placeholder="Your name" />
        </label>
        <label className="block text-[14px] font-semibold text-ink">
          Company
          <input name="company" autoComplete="organization" className={field} placeholder="Company name" />
        </label>
        <label className="block text-[14px] font-semibold text-ink">
          Phone <span className="text-red-600">*</span>
          <input name="phone" required type="tel" autoComplete="tel" inputMode="tel" pattern="[0-9+\s\-]{8,15}" className={field} placeholder="+91" />
        </label>
        <label className="block text-[14px] font-semibold text-ink">
          Email
          <input name="email" type="email" autoComplete="email" className={field} placeholder="you@company.com" />
        </label>
        <label className="block text-[14px] font-semibold text-ink sm:col-span-2">
          I&apos;m interested in <span className="text-red-600">*</span>
          <select name="topic" required defaultValue="" className={field}>
            <option value="" disabled>Choose a product or service</option>
            {enquiryTopics.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="block text-[14px] font-semibold text-ink sm:col-span-2">
          Message
          <textarea name="message" rows={4} className={field} placeholder="Tell us about your business and what you need help with" />
        </label>
      </div>

      <button type="submit" disabled={pending} className={`mt-8 w-full sm:w-auto ${buttonBase} ${buttonStyles.primary}`}>
        {pending ? "Sending…" : "Send enquiry"} <Send className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
      </button>
      <p className="mt-4 text-[13px] text-muted">We use your details only to reply to your enquiry, and never share them.</p>
    </form>
  );
}
