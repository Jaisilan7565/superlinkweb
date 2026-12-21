"use client";

/**
 * Image loader for next/image (Render build only; see next.config.ts).
 *
 * Unsplash photos are resized by Unsplash's own image CDN (imgix), so Render
 * never downloads and re-encodes them: that took about a second per photo and
 * enough memory to restart the free 512 MB instance when a cold page asked
 * for a dozen at once. Anything else (our own logos in public/) is served as
 * the file itself: a custom loader turns off Next's /_next/image route.
 */
export default function imageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  if (src.startsWith("https://images.unsplash.com/")) {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(quality ?? 75));
    url.searchParams.set("auto", "format");
    if (!url.searchParams.has("fit")) url.searchParams.set("fit", "max");
    return url.toString();
  }
  return src;
}
