import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, Inbox } from "lucide-react";
import EnquiryCard from "@/components/admin/EnquiryCard";
import { requireAdmin } from "@/lib/auth/admin";
import { adminHref } from "@/lib/auth/admin-path";
import { getStore, type Enquiry } from "@/lib/store";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requireAdmin();
  let enquiries: Enquiry[] = [];
  let storeError = "";
  try {
    enquiries = await getStore().listEnquiries();
  } catch (error) {
    storeError = error instanceof Error ? error.message : "Storage is not available.";
  }
  const count = (s: Enquiry["status"]) => enquiries.filter((e) => e.status === s).length;
  const tiles = [
    { label: "New enquiries", value: count("new"), tone: "text-amber-700" },
    { label: "Contacted", value: count("contacted"), tone: "text-blue-700" },
    { label: "Closed", value: count("closed"), tone: "text-green-700" },
    { label: "All enquiries", value: enquiries.length, tone: "text-navy" },
  ];

  return (
    <div className="max-w-[1100px]">
      <h1 className="text-[30px] font-extrabold">Dashboard</h1>
      <p className="mt-1 text-[15px] text-muted">Welcome back. Here is what is happening on your website.</p>

      {storeError && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-[14.5px] text-red-800">{storeError}</p>}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-line bg-white p-6 shadow-[0_10px_26px_-14px_rgba(11,21,51,.18)]">
            <p className={`font-heading text-[38px] font-extrabold leading-none ${t.tone}`}>{t.value}</p>
            <p className="mt-2 text-[14.5px]">{t.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href={adminHref("/enquiries")} className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-6 shadow-[0_10px_26px_-14px_rgba(11,21,51,.18)] hover:border-navy/40">
          <span className="grid size-12 place-items-center rounded-xl bg-navy text-white"><Inbox className="size-5" /></span>
          <span className="flex-1"><span className="block font-bold text-ink">Enquiries</span><span className="text-[14px]">Call back, update status, keep track</span></span>
          <ArrowRight className="size-5 text-navy transition-transform group-hover:translate-x-1" />
        </Link>
        <Link href={adminHref("/content")} className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-6 shadow-[0_10px_26px_-14px_rgba(11,21,51,.18)] hover:border-navy/40">
          <span className="grid size-12 place-items-center rounded-xl bg-navy text-white"><FileText className="size-5" /></span>
          <span className="flex-1"><span className="block font-bold text-ink">Website content</span><span className="text-[14px]">Edit contact details, products, FAQs and more</span></span>
          <ArrowRight className="size-5 text-navy transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <h2 className="mt-12 text-[20px] font-bold">Latest enquiries</h2>
      <div className="mt-4 space-y-4">
        {enquiries.slice(0, 5).map((e) => <EnquiryCard key={e.id} e={e} />)}
        {!enquiries.length && !storeError && <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-[15px] text-muted">No enquiries yet. They will appear here when visitors use the contact form.</p>}
      </div>
    </div>
  );
}
