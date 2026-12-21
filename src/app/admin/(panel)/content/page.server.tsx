import type { Metadata } from "next";
import Link from "next/link";
import {
  CompanyEditor,
  FaqsEditor,
  ProductsEditor,
  ServicesEditor,
  StatsEditor,
  TestimonialsEditor,
} from "@/components/admin/ContentEditor";
import { products, services } from "@/content/site";
import { requireAdmin } from "@/lib/auth/admin";
import { adminHref } from "@/lib/auth/admin-path";
import { cleanCompany, cleanFaqs, cleanProducts, cleanServices, cleanStats, cleanTestimonials, type SectionKey } from "@/lib/content-schema";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "Website content" };

const tabs: { key: SectionKey; label: string; text: string }[] = [
  { key: "company", label: "Contact details", text: "Phone, WhatsApp, email, address and social links." },
  { key: "stats", label: "Numbers", text: "The counting numbers shown across the site." },
  { key: "products", label: "Products", text: "Text on each product page and card." },
  { key: "services", label: "Services", text: "Summary and points for each service." },
  { key: "testimonials", label: "Reviews", text: "What clients say, on the home page." },
  { key: "faqs", label: "FAQs", text: "Questions and answers on the contact page." },
];

export default async function ContentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = tabs.find((t) => t.key === sp.tab) ?? tabs[0];

  // Read straight from storage (not the website cache) so the editor always shows the latest save.
  let saved: Record<string, unknown> = {};
  let storeError = "";
  try {
    saved = await getStore().getContent();
  } catch (error) {
    storeError = error instanceof Error ? error.message : "Storage is not available.";
  }

  return (
    <div className="max-w-[920px]">
      <h1 className="text-[30px] font-extrabold">Website content</h1>
      <p className="mt-1 text-[15px] text-muted">Edit the text on your website. Saved changes go live straight away.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={adminHref(`/content?tab=${t.key}`)}
            className={`rounded-full border px-4 py-2 text-[14px] font-semibold transition-colors ${tab.key === t.key ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-navy"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <h2 className="mt-8 text-[20px] font-bold">{tab.label}</h2>
      <p className="mt-1 text-[14.5px] text-muted">{tab.text}</p>

      {storeError ? (
        <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-[14.5px] text-red-800">{storeError}</p>
      ) : (
        <div className="mt-5" key={tab.key}>
          {tab.key === "company" && <CompanyEditor initial={cleanCompany(saved.company)} />}
          {tab.key === "stats" && <StatsEditor initial={cleanStats(saved.stats)} />}
          {tab.key === "products" && <ProductsEditor initial={cleanProducts(saved.products)} names={products.map((p) => ({ slug: p.slug, name: p.name }))} />}
          {tab.key === "services" && <ServicesEditor initial={cleanServices(saved.services)} names={services.map((s) => ({ id: s.id, name: s.short }))} />}
          {tab.key === "testimonials" && <TestimonialsEditor initial={cleanTestimonials(saved.testimonials)} />}
          {tab.key === "faqs" && <FaqsEditor initial={cleanFaqs(saved.faqs)} />}
        </div>
      )}
    </div>
  );
}
