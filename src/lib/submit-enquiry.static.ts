/**
 * Static (FTP) build only: sends the form to POST /api/enquiry on the Render
 * server. NEXT_PUBLIC_API_URL is the Render address, baked in at build time.
 */
export type EnquiryResult = { ok: true } | { ok: false; error: string };

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

export async function submitEnquiry(form: FormData): Promise<EnquiryResult> {
  const res = await fetch(`${API}/api/enquiry`, { method: "POST", body: form });
  try {
    return (await res.json()) as EnquiryResult;
  } catch {
    return { ok: false, error: "We could not send your enquiry just now." };
  }
}
