import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import { Suspense } from "react";
import LoginForm from "@/components/admin/LoginForm";
import { adminConfigured } from "@/lib/auth/admin";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-16">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image src="/logo-mark.png" alt="" width={56} height={54} priority />
          <h1 className="mt-4 text-[26px] font-extrabold">SuperLink Admin</h1>
          <p className="mt-1 text-[15px] text-muted">Manage enquiries and website content</p>
        </div>
        <Suspense fallback={<div className="h-[320px] animate-pulse rounded-2xl border border-line bg-white" />}>
          <LoginCard />
        </Suspense>
      </div>
    </main>
  );
}

async function LoginCard() {
  await connection(); // read the settings at request time, not at build time
  if (!adminConfigured()) {
    return (
      <div className="rounded-2xl border border-line bg-white p-8 shadow-[0_12px_32px_-14px_rgba(11,21,51,.18)]">
        <h2 className="text-[19px] font-bold">Admin login is not set up yet</h2>
        <p className="mt-3 text-[15px] leading-relaxed">
          In the project folder, run <code className="rounded bg-mist px-1.5 py-0.5 text-[14px] text-ink">npm run admin:setup</code>,
          choose your email and password, then restart the website.
        </p>
      </div>
    );
  }
  return <LoginForm />;
}
