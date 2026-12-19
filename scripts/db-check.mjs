#!/usr/bin/env node
/**
 * npm run db:check
 * Connects with DATABASE_URL (shell, or .env.local) and creates the app's
 * tables if they are missing. Never prints the password.
 */
import { existsSync, readFileSync } from "node:fs";
import postgres from "postgres";

let raw = process.env.DATABASE_URL;
if (!raw && existsSync(".env.local")) {
  raw = readFileSync(".env.local", "utf8").match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m)?.[1];
}
if (!raw) {
  console.error("No DATABASE_URL in the shell or .env.local.");
  process.exit(1);
}

let url;
try {
  url = new URL(raw.trim());
} catch {
  console.error("DATABASE_URL is not a valid address. A password with @ # / ? : % must have them written as %40 %23 %2F %3F %3A %25.");
  process.exit(1);
}
if (/YOUR-PASSWORD/i.test(url.password)) {
  console.error("Replace [YOUR-PASSWORD] in DATABASE_URL with the real database password.");
  process.exit(1);
}
url.searchParams.delete("pgbouncer");
url.searchParams.delete("connection_limit");
console.log(`Connecting to ${url.hostname}:${url.port || 5432} as ${url.username} ...`);

const sql = postgres(url.toString(), { ssl: "require", prepare: false, max: 1, connect_timeout: 15, onnotice: () => {} });
try {
  const [r] = await sql`select version() as v`;
  console.log("Connected:", String(r.v).split(" ").slice(0, 2).join(" "));
  await sql`create table if not exists enquiries (
    id uuid primary key default gen_random_uuid(),
    created_at timestamptz not null default now(),
    name text not null, company text not null default '', phone text not null,
    email text not null default '', topic text not null, message text not null default '',
    status text not null default 'new')`;
  await sql`create table if not exists site_content (
    section text primary key, value jsonb not null, updated_at timestamptz not null default now())`;
  await sql`alter table enquiries enable row level security`;
  await sql`alter table site_content enable row level security`;
  const tables = await sql`select table_name from information_schema.tables
    where table_schema = 'public' and table_name in ('enquiries', 'site_content') order by table_name`;
  const [{ count }] = await sql`select count(*)::int as count from enquiries`;
  console.log("Tables ready:", tables.map((t) => t.table_name).join(", "), `(${count} enquiries)`);
} catch (error) {
  console.error("FAILED:", error.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
