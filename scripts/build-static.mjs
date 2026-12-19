#!/usr/bin/env node
/**
 * Builds the public website as plain files in out/, for the FTP host.
 *
 * Runs `next build` with BUILD_TARGET=static (see next.config.ts): the admin
 * panel, /api routes and proxy are left out, because those run on Render.
 *
 * Needs NEXT_PUBLIC_API_URL, the Render address the forms post to, e.g.
 *   NEXT_PUBLIC_API_URL=https://superlinkweb.onrender.com
 * (in .env.local, or set in the shell).
 *
 * A plain-files copy: admin edits only show after rebuilding and uploading
 * again. The live setup is npm run build:ftp (the FTP host passes everything
 * through to Render); this stays as a fallback.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

// Settings come from the shell, or else the env files.
function setting(name) {
  if (process.env[name]) return process.env[name].trim();
  for (const file of [".env.production.local", ".env.local", ".env.production", ".env"]) {
    const full = path.join(root, file);
    if (!existsSync(full)) continue;
    const m = readFileSync(full, "utf8").match(new RegExp(`^${name}\\s*=\\s*"?([^"\\r\\n]*)"?`, "m"));
    if (m && m[1].trim()) return m[1].trim();
  }
  return "";
}
process.env.NEXT_PUBLIC_API_URL = setting("NEXT_PUBLIC_API_URL");
const api = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(api)) {
  console.error("Set NEXT_PUBLIC_API_URL to the Render address (e.g. https://superlinkweb.onrender.com) before building.");
  process.exit(1);
}

rmSync(path.join(root, "out"), { recursive: true, force: true });

// Next.js keeps a static export's build files in .next too, which would
// overwrite a server build there (npm run build / npm start). Park it.
const dotNext = path.join(root, ".next");
const parked = path.join(root, ".next-server-build");
let didPark = false;
if (existsSync(dotNext)) {
  try {
    rmSync(parked, { recursive: true, force: true });
    renameSync(dotNext, parked);
    didPark = true;
  } catch {
    console.warn("Could not move .next aside (is `next dev` running?). Run `npm run build` again before `npm start`.");
  }
}
function unpark() {
  if (!didPark) return;
  rmSync(dotNext, { recursive: true, force: true });
  renameSync(parked, dotNext);
}

const next = path.join(root, "node_modules", "next", "dist", "bin", "next");
const result = spawnSync(process.execPath, [next, "build"], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_API_URL: api, BUILD_TARGET: "static", NEXT_TELEMETRY_DISABLED: "1" },
});
unpark();
if (result.status !== 0) process.exit(result.status ?? 1);

// The client asks for prefetch segments as flat names
// (about/__next.!xyz.about.__PAGE__.txt), but the export writes them nested
// (about/__next.!xyz/about/__PAGE__.txt). A plain file host cannot rewrite one
// to the other, so write a flat copy next to each nested file.
const out = path.join(root, "out");
let flattened = 0;
function flatten(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith("__next.")) {
      for (const file of walk(full)) {
        const flat = path.join(dir, [entry.name, ...path.relative(full, file).split(path.sep)].join("."));
        if (!existsSync(flat)) { copyFileSync(file, flat); flattened++; }
      }
    } else if (entry.name !== "_next") {
      flatten(full);
    }
  }
}
function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}
flatten(out);
console.log(`Wrote ${flattened} flat prefetch files.`);

// Apache settings for the FTP host.
writeFileSync(
  path.join(root, "out", ".htaccess"),
  `Options -Indexes
DirectoryIndex index.html
ErrorDocument 404 /404.html

# Force https (remove the # signs once the SSL certificate is active on the host)
# RewriteEngine On
# RewriteCond %{HTTPS} off
# RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# Pages always fresh; everything else (hashed _next files, images) cached
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType text/html "access plus 0 seconds"
  ExpiresDefault "access plus 1 month"
</IfModule>
`,
);
console.log(`\nStatic site ready in out/ (forms post to ${api}/api/enquiry).\nUpload everything inside out/ to the FTP root.`);
