/**
 * The FTP host's page cache (render-proxy.php keeps a copy of every public page
 * it fetches from Render, so most visits never wait for Render).
 *
 * purgeSiteCache() tells it to drop those copies: after an admin save, so the
 * edit shows at once, and after a deploy, so visitors get the new version.
 */

/** The website's own address: the first entry of ALLOWED_ORIGINS. */
export function siteOrigin(): string | null {
  const first = (process.env.ALLOWED_ORIGINS ?? "").split(",")[0]?.trim();
  try {
    return first ? new URL(first).origin : null;
  } catch {
    return null;
  }
}

export async function purgeSiteCache(reason: string): Promise<boolean> {
  const key = process.env.ADMIN_PROXY_KEY;
  const site = siteOrigin();
  if (!key || !site) return false;
  try {
    const res = await fetch(`${site}/render-proxy.php?purge=1`, {
      method: "POST",
      headers: { "x-admin-proxy-key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.warn(`[site-cache] purge (${reason}) answered ${res.status}`);
    return res.ok;
  } catch (error) {
    console.warn(`[site-cache] purge (${reason}) failed:`, error instanceof Error ? error.message : error);
    return false;
  }
}
