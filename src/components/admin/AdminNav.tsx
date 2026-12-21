"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Inbox, LayoutDashboard } from "lucide-react";

const items = [
  { path: "", label: "Dashboard", icon: LayoutDashboard },
  { path: "/enquiries", label: "Enquiries", icon: Inbox },
  { path: "/content", label: "Website content", icon: FileText },
];

/**
 * `base` is the panel's public address (ADMIN_PATH). The server renders under
 * /admin and the browser shows the secret address, so the active item is
 * worked out with either prefix removed: both sides agree and nothing flickers.
 */
export default function AdminNav({ base }: { base: string }) {
  const pathname = usePathname();
  const prefix = pathname.startsWith(base) ? base : "/admin";
  const rest = pathname.slice(prefix.length);
  return (
    <nav className="flex gap-1 lg:flex-col" aria-label="Admin">
      {items.map((it) => {
        const active = it.path === "" ? rest === "" || rest === "/" : rest.startsWith(it.path);
        return (
          <Link
            key={it.path}
            href={`${base}${it.path}`}
            className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-[14.5px] font-medium transition-colors ${active ? "bg-navy text-white" : "text-ink hover:bg-navy-50"}`}
          >
            <it.icon className="size-[18px]" aria-hidden />
            <span className="hidden sm:inline">{it.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
