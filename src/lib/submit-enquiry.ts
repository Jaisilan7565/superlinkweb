/**
 * How the forms send an enquiry. On the Next.js server (Render) this is the
 * Server Action. The static FTP build swaps in submit-enquiry.static.ts, which
 * posts to the Render API instead (see next.config.ts).
 */
export { submitEnquiry } from "@/app/(site)/contact/actions";
export type { EnquiryResult } from "@/lib/enquiry";
