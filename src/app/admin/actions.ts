"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { adminConfigured, requireAdmin } from "@/lib/auth/admin";
import { adminHref } from "@/lib/auth/admin-path";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionToken, SESSION_COOKIE, SESSION_HOURS, sessionSecret } from "@/lib/auth/session";
import { getStore, type EnquiryStatus } from "@/lib/store";
import { CONTENT_TAG } from "@/lib/content";
import { purgeSiteCache } from "@/lib/site-cache";
import { isSectionKey, sections } from "@/lib/content-schema";

/* ---------- Login ---------- */

const attempts = new Map<string, { count: number; until: number }>();
const MAX_TRIES = 5;
const LOCK_MS = 10 * 60_000;

export type LoginState = { error?: string };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!adminConfigured()) return { error: "The admin login is not set up yet." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const rec = attempts.get(ip);
  if (rec && rec.until > now) return { error: "Too many attempts. Please wait 10 minutes and try again." };

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const okEmail = email === String(process.env.ADMIN_EMAIL).trim().toLowerCase();
  const okPassword = await verifyPassword(password, String(process.env.ADMIN_PASSWORD_HASH));

  if (!okEmail || !okPassword) {
    const count = (rec && rec.until <= now && rec.count >= MAX_TRIES ? 0 : rec?.count ?? 0) + 1;
    attempts.set(ip, { count, until: count >= MAX_TRIES ? now + LOCK_MS : 0 });
    return { error: "Email or password is incorrect." };
  }

  attempts.delete(ip);
  const token = await createSessionToken(sessionSecret()!);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: adminHref(),
    maxAge: SESSION_HOURS * 3600,
  });
  redirect(adminHref());
}

export async function logout() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: adminHref() });
  redirect(adminHref("/login"));
}

/* ---------- Enquiries ---------- */

const STATUSES: EnquiryStatus[] = ["new", "contacted", "closed"];

export async function setEnquiryStatus(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "") as EnquiryStatus;
  if (!id || !STATUSES.includes(status)) return;
  await getStore().setEnquiryStatus(id, status);
  revalidatePath("/admin", "layout");
}

export async function deleteEnquiry(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  if (!id) return;
  await getStore().deleteEnquiry(id);
  revalidatePath("/admin", "layout");
}

/* ---------- Website content ---------- */

export type SaveResult = { ok: true; value: unknown } | { ok: false; error: string };

/**
 * Saves one content section. The value is cleaned with the same rules the
 * website uses, so what is stored is exactly what visitors will see. The
 * cleaned value is sent back so the editor shows it.
 */
export async function saveContent(section: string, value: unknown): Promise<SaveResult> {
  await requireAdmin();
  if (!isSectionKey(section)) return { ok: false, error: "Unknown section." };
  const clean = sections[section](value);
  try {
    await getStore().saveContentSection(section, clean);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not save. Please try again." };
  }
  updateTag(CONTENT_TAG);
  await purgeSiteCache("content saved"); // the FTP host's saved pages
  return { ok: true, value: clean };
}

/** Puts one section back to the original website text. */
export async function resetContent(section: string): Promise<SaveResult> {
  await requireAdmin();
  if (!isSectionKey(section)) return { ok: false, error: "Unknown section." };
  try {
    await getStore().saveContentSection(section, null);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not reset. Please try again." };
  }
  updateTag(CONTENT_TAG);
  await purgeSiteCache("content saved"); // the FTP host's saved pages
  return { ok: true, value: sections[section](null) };
}
