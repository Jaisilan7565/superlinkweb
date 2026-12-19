import type { Metadata } from "next";
import Link from "next/link";
import EnquiryCard from "@/components/admin/EnquiryCard";
import { requireAdmin } from "@/lib/auth/admin";
import { adminHref } from "@/lib/auth/admin-path";
import { getStore, type Enquiry } from "@/lib/store";

export const metadata: Metadata = { title: "Enquiries" };

const tabs = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "contacted", label: "Contacted" },
  { key: "closed", label: "Closed" },
] as const;

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && tabs.some((t) => t.key === sp.status) ? sp.status : "all";

  let all: Enquiry[] = [];
  let storeError = "";
  try {
    all = await getStore().listEnquiries();
  } catch (error) {
    storeError = error instanceof Error ? error.message : "Storage is not available.";
  }
  const shown = status === "all" ? all : all.filter((e) => e.status === status);

  return (
    <div className="max-w-[1000px]">
      <h1 className="text-[30px] font-extrabold">Enquiries</h1>
      <p className="mt-1 text-[15px] text-muted">Everything sent through the contact form on your website.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const n = t.key === "all" ? all.length : all.filter((e) => e.status === t.key).length;
          return (
            <Link
              key={t.key}
              href={adminHref(t.key === "all" ? "/enquiries" : `/enquiries?status=${t.key}`)}
              className={`rounded-full border px-4 py-2 text-[14px] font-semibold transition-colors ${status === t.key ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-navy"}`}
            >
              {t.label} <span className="opacity-70">({n})</span>
            </Link>
          );
        })}
      </div>

      {storeError && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-[14.5px] text-red-800">{storeError}</p>}

      <div className="mt-6 space-y-4">
        {shown.map((e) => <EnquiryCard key={e.id} e={e} />)}
        {!shown.length && !storeError && <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-[15px] text-muted">No enquiries here yet.</p>}
      </div>
    </div>
  );
}
