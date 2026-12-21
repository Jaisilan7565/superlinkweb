/**
 * Runs once when the server starts (only in the Render build: the .server.ts
 * name is in its pageExtensions). After a deploy, the FTP host's saved pages
 * belong to the old version, so drop them: once now, and once more after the
 * old instance has stopped serving, in case it refilled the cache meanwhile.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (!process.env.ADMIN_PROXY_KEY) return;

  const { purgeSiteCache } = await import("@/lib/site-cache");
  void purgeSiteCache("server start");
  setTimeout(() => void purgeSiteCache("after deploy"), 3 * 60_000).unref();
}
