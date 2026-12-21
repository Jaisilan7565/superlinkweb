import "server-only";
import { buildContent, type SiteContent } from "@/lib/content-schema";
import { getStore } from "@/lib/store";

export const CONTENT_TAG = "site-content";

/**
 * Static (FTP) build only: the same content as content.ts, read once during
 * the build, without "use cache" (Cache Components are off for static exports).
 * With DATABASE_URL set at build time, it includes the admin panel's edits.
 */
let cached: Promise<SiteContent> | undefined;

export function getContent(): Promise<SiteContent> {
  return (cached ??= (async () => {
    let saved: Record<string, unknown> = {};
    try {
      saved = await getStore().getContent();
    } catch (error) {
      console.error("[content] using defaults, store not available:", error);
    }
    return buildContent(saved);
  })());
}
