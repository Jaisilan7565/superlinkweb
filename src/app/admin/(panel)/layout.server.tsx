import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink, LogOut } from "lucide-react";
import AdminNav from "@/components/admin/AdminNav";
import { logout } from "@/app/admin/actions";
import { adminHref } from "@/lib/auth/admin-path";

/** Admin pages read the session on every request, so they are not prerendered. */
export const instant = false;

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-line bg-white px-4 py-3 lg:h-screen lg:flex-col lg:items-stretch lg:justify-start lg:border-b-0 lg:border-r lg:p-5">
        <Link href={adminHref()} className="flex items-center gap-2.5 lg:mb-8">
          <Image src="/logo-mark.png" alt="" width={34} height={33} />
          <span className="hidden leading-none sm:block">
            <span className="block font-heading text-[17px] font-extrabold text-navy">SuperLink</span>
            <span className="mt-1 block text-[10px] font-semibold tracking-[0.14em] text-green">ADMIN PANEL</span>
          </span>
        </Link>
        <AdminNav base={adminHref()} />
        <div className="flex items-center gap-1 lg:mt-auto lg:flex-col lg:items-stretch lg:border-t lg:border-line lg:pt-4">
          <Link href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-[14.5px] font-medium text-ink hover:bg-navy-50">
            <ExternalLink className="size-[18px]" aria-hidden /><span className="hidden sm:inline">View website</span>
          </Link>
          <form action={logout}>
            <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-[14.5px] font-medium text-ink hover:bg-red-50 hover:text-red-700">
              <LogOut className="size-[18px]" aria-hidden /><span className="hidden sm:inline">Sign out</span>
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-line bg-white" />}>{children}</Suspense>
      </main>
    </div>
  );
}
