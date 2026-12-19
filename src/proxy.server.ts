import { NextResponse, type NextRequest } from "next/server";
import { adminBase, adminHidden, INTERNAL_ADMIN } from "@/lib/auth/admin-path";
import { SESSION_COOKIE, sessionSecret, verifySessionToken } from "@/lib/auth/session";

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** Compares without stopping at the first different character. */
function sameSecret(given: string | null, expected: string) {
  if (!given || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/** The website's own address: the first entry of ALLOWED_ORIGINS. */
function siteOrigin(): string | null {
  const first = (process.env.ALLOWED_ORIGINS ?? "").split(",")[0]?.trim();
  try {
    return first ? new URL(first).origin : null;
  } catch {
    return null;
  }
}

/**
 * Gate for pages.
 * - With ADMIN_PROXY_KEY set, the site is meant to be seen through
 *   render-proxy.php on the website's own domain, which sends the key. Pages
 *   opened on the onrender.com address redirect there; the admin panel there
 *   looks like it does not exist.
 * - With ADMIN_PATH set: /<ADMIN_PATH>/... is rewritten to the admin pages,
 *   and /admin/... answers 404 as if it did not exist.
 * - Anything in the panel except the login page needs a valid session.
 *   Each admin page and action checks again on its own.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const base = adminBase();
  const proxyKey = process.env.ADMIN_PROXY_KEY;
  const viaSite = !proxyKey || sameSecret(request.headers.get("x-admin-proxy-key"), proxyKey);
  const isAdmin = under(pathname, base) || under(pathname, INTERNAL_ADMIN);

  if (!viaSite && !isAdmin && (request.method === "GET" || request.method === "HEAD")) {
    const site = siteOrigin();
    if (site) return NextResponse.redirect(new URL(`${pathname}${search}`, site), 308);
  }

  if (adminHidden() && under(pathname, INTERNAL_ADMIN)) {
    // No such page: render the normal 404.
    return NextResponse.rewrite(new URL("/_admin-not-found", request.url));
  }
  if (!under(pathname, base)) return NextResponse.next();
  if (!viaSite) return NextResponse.rewrite(new URL("/_admin-not-found", request.url));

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
