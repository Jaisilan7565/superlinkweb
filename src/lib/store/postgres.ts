import "server-only";
import postgres from "postgres";
import type { ContentOverrides, Enquiry, EnquiryStatus, Store } from "./types";

/**
 * Postgres store, used when DATABASE_URL is set. Works with any Postgres
 * (Supabase, Neon, Render). For Supabase, use the pooler connection string
 * (Session pooler, port 5432, or Transaction pooler, port 6543): Render cannot
 * reach Supabase's direct address, which is IPv6 only.
 */
export function createPostgresStore(rawUrl: string): Store {
  // Prisma-style strings from Supabase carry ?pgbouncer=true, which this driver
  // would send to the server as a setting and be refused. Drop it.
  const parsed = new URL(rawUrl);
  parsed.searchParams.delete("pgbouncer");
  parsed.searchParams.delete("connection_limit");
  const url = parsed.toString();

  const sql = postgres(url, {
    ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require",
    prepare: false, // needed for Supabase's Transaction pooler, harmless otherwise
    max: 5,
    idle_timeout: 30,
    connect_timeout: 15,
    onnotice: () => {}, // "relation already exists" notices from create table if not exists
  });

  let ready: Promise<unknown> | undefined;
  const init = () =>
    (ready ??= (async () => {
      await sql`create table if not exists enquiries (
        id uuid primary key default gen_random_uuid(),
        created_at timestamptz not null default now(),
        name text not null, company text not null default '', phone text not null,
        email text not null default '', topic text not null, message text not null default '',
        status text not null default 'new')`;
      await sql`create table if not exists site_content (
        section text primary key, value jsonb not null, updated_at timestamptz not null default now())`;
      // Supabase exposes public tables through its web API: row-level security
      // with no policies closes that. This app's own login (the table owner)
      // is not affected.
      await sql`alter table enquiries enable row level security`;
      await sql`alter table site_content enable row level security`;
    })().catch((error) => {
      ready = undefined; // try again on the next request
      throw error;
    }));

  const toEnquiry = (r: Record<string, unknown>): Enquiry => ({
    id: String(r.id),
    createdAt: new Date(r.created_at as string).toISOString(),
    name: String(r.name),
    company: String(r.company),
    phone: String(r.phone),
    email: String(r.email),
    topic: String(r.topic),
    message: String(r.message),
    status: r.status as EnquiryStatus,
  });

  return {
    async addEnquiry(e) {
      await init();
      const rows = await sql`insert into enquiries (name, company, phone, email, topic, message)
        values (${e.name}, ${e.company}, ${e.phone}, ${e.email}, ${e.topic}, ${e.message}) returning *`;
      return toEnquiry(rows[0]);
    },
    async listEnquiries() {
      await init();
      return (await sql`select * from enquiries order by created_at desc limit 1000`).map(toEnquiry);
    },
    async setEnquiryStatus(id, status) {
      await init();
      await sql`update enquiries set status = ${status} where id = ${id}`;
    },
    async deleteEnquiry(id) {
      await init();
      await sql`delete from enquiries where id = ${id}`;
    },
    async getContent() {
      await init();
      const rows = await sql`select section, value from site_content`;
      const out: ContentOverrides = {};
      for (const r of rows) out[String(r.section)] = r.value;
      return out;
    },
    async saveContentSection(section, value) {
      await init();
      await sql`insert into site_content (section, value) values (${section}, ${sql.json(value as postgres.JSONValue)})
        on conflict (section) do update set value = excluded.value, updated_at = now()`;
    },
  };
}
