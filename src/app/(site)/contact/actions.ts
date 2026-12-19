"use server";

import { headers } from "next/headers";
import { clientIp, processEnquiry, type EnquiryResult } from "@/lib/enquiry";

export type { EnquiryResult };

/** Public action: used when the site itself is served by Next.js (Render). */
export async function submitEnquiry(form: FormData): Promise<EnquiryResult> {
  return processEnquiry(form, clientIp(await headers()));
}
