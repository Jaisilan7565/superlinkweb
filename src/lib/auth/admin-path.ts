/**
 * The admin panel's public address.
 *
 * Set ADMIN_PATH (e.g. "sl-manage-8f3k2q") and the panel is served at
 * /sl-manage-8f3k2q, while /admin answers 404, so nobody finds the login page
 * by guessing. Unset (local development), it stays at /admin.
 *
 * The files still live in src/app/admin: proxy.server.ts rewrites the secret
 * address to them.
 */
export const INTERNAL_ADMIN = "/admin";

export function adminBase(): string {
  const raw = (process.env.ADMIN_PATH ?? "").trim().replace(/^\/+|\/+$/g, "");
  if (!raw || raw === "admin" || !/^[A-Za-z0-9_-]{6,64}$/.test(raw)) return INTERNAL_ADMIN;
  return `/${raw}`;
}

/** A link inside the admin panel, e.g. adminHref("/enquiries"). */
export function adminHref(path = ""): string {
  return `${adminBase()}${path}`;
}

/** True when the panel is hidden behind ADMIN_PATH. */
export function adminHidden(): boolean {
  return adminBase() !== INTERNAL_ADMIN;
}
