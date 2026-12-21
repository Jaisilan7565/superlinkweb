import type { NextConfig } from "next";

/**
 * Two builds from one codebase:
 * - `npm run build`        full app for Render (admin panel, /api/*, Server Actions)
 * - `npm run build:static` public pages only, as plain files in out/ for the FTP host
 *   (see scripts/build-static.mjs).
 *
 * Route files that need a server (admin pages, /api routes, proxy) are named
 * page.server.tsx / route.server.ts / proxy.server.ts: only the Render build
 * lists "server.tsx" in pageExtensions, so the static build leaves them out.
 * Modules named *.static.ts(x) replace their normal twin in the static build.
 */
const isStatic = process.env.BUILD_TARGET === "static";

const extensions = [".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"];

/**
 * The website's own domains (ALLOWED_ORIGINS, e.g. "https://superlinkit.com,
 * https://www.superlinkit.com"). The admin panel is used there through
 * admin-proxy.php, so its Server Actions arrive with that Origin.
 */
const siteHosts = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((o) => {
    try {
      return new URL(o.trim()).host;
    } catch {
      return "";
    }
  })
  .filter(Boolean);

const nextConfig: NextConfig = isStatic
  ? {
      output: "export",
      pageExtensions: ["tsx", "ts", "jsx", "js"],
      // The export folder. Next.js still puts its build files in .next, so
      // scripts/build-static.mjs moves a server build there aside meanwhile.
      distDir: "out",
      // The admin pages' typed routes don't exist in this build; `npm run build`
      // (Render) type-checks the whole project.
      typescript: { ignoreBuildErrors: true },
      trailingSlash: true, // /about/index.html, which Apache serves without rewrites
      images: { unoptimized: true },
      turbopack: {
        resolveExtensions: [".static.tsx", ".static.ts", ...extensions],
        rules: {
          "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
        },
      },
    }
  : {
      pageExtensions: ["server.tsx", "server.ts", "tsx", "ts", "jsx", "js"],
      cacheComponents: true,
      partialPrefetching: true,
      experimental: {
        serverActions: { allowedOrigins: siteHosts },
      },
      images: {
        // Unsplash resizes its own photos; see src/lib/image-loader.ts.
        loader: "custom",
        loaderFile: "./src/lib/image-loader.ts",
        remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com", pathname: "/**" }],
        qualities: [75, 85],
      },
      turbopack: {
        rules: {
          "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
        },
      },
    };

export default nextConfig;
