/**
 * How the forms send an enquiry on the Next.js server (Render): a POST to this
 * site's own /api/enquiry. A plain URL, unlike a Server Action, whose ID changes
 * with every build, so a page left open across a deploy can still send.
 * The static FTP build swaps in submit-enquiry.static.ts, which posts to the
 * Render address instead (see next.config.ts).
 */
import type { EnquiryResult } from "@/lib/enquiry";

export type { EnquiryResult };

export async function submitEnquiry(form: FormData): Promise<EnquiryResult> {
  try {
    const res = await fetch("/api/enquiry", { method: "POST", body: form });
    return (await res.json()) as EnquiryResult;
  } catch {
    return { ok: false, error: "We could not send your enquiry just now." };
  }
}
