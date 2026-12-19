import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, sessionSecret, verifySessionToken } from "./session";
import { adminHref } from "./admin-path";

/** All three settings must exist, otherwise the admin panel stays locked. */
export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD_HASH && sessionSecret());
}

export async function isAdmin(): Promise<boolean> {
  // Read the cookie first: it makes every admin page a per-request check, so a
  // build made before the login was set up never bakes in a redirect.
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!adminConfigured()) return false;
  // The expiry check reads the clock, which must happen at request time.
  await io();
  return verifySessionToken(token, sessionSecret());
}

/** Call at the top of every admin page and every admin server action. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect(adminHref("/login"));
}
