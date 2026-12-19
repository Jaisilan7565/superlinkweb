import { NextResponse, type NextRequest } from "next/server";
import { adminBase, adminHidden, INTERNAL_ADMIN } from "@/lib/auth/admin-path";
import { SESSION_COOKIE, sessionSecret, verifySessionToken } from "@/lib/auth/session";

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/**
 * Admin panel gate.
 * - With ADMIN_PATH set: /<ADMIN_PATH>/... is rewritten to the admin pages,
 *   and /admin/... answers 404 as if it did not exist.
 * - Anything in the panel except the login page needs a valid session.
 *   Each admin page and action checks again on its own.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const base = adminBase();

  if (adminHidden() && under(pathname, INTERNAL_ADMIN)) {
    // No such page: render the normal 404.
    return NextResponse.rewrite(new URL("/_admin-not-found", request.url));
  }
  if (!under(pathname, base)) return NextResponse.next();

  const rest = pathname.slice(base.length); // "", "/login", "/enquiries", ...
  if (rest !== "/login") {
    const ok = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value, sessionSecret());
    if (!ok) return NextResponse.redirect(new URL(`${base}/login`, request.url));
  }

  const res = adminHidden()
    ? NextResponse.rewrite(new URL(`${INTERNAL_ADMIN}${rest}${search}`, request.url))
    : NextResponse.next();
  // Keep the panel out of search engines.
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  // Every page request (the secret path is only known at runtime), but not
  // the API, Next's own files or images.
  matcher: ["/((?!api/|_next/|favicon\\.ico|icon\\.png|apple-icon\\.png|.*\\.(?:png|jpe?g|svg|webp|ico|txt|xml)$).*)"],
};
