import { connection } from "next/server";

/**
 * GET /api/health: Render's health check (healthCheckPath in render.yaml).
 * Answers 200 while the server is up. It does not touch the database or mail
 * server, so an outage there never makes Render restart a healthy app.
 * Add ?deep=1 to also check the database by hand.
 */
export async function GET(request: Request) {
  await connection(); // answer at request time, never a build-time copy

  const body: Record<string, unknown> = {
    status: "ok",
    time: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    commit: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? null,
    database: process.env.DATABASE_URL ? "configured" : "not configured",
    mail: process.env.RESEND_API_KEY || (process.env.SMTP_USER && process.env.SMTP_PASS) ? "configured" : "not configured",
  };

  if (new URL(request.url).searchParams.get("deep") === "1") {
    try {
      const { getStore } = await import("@/lib/store");
      await getStore().getContent();
      body.databaseCheck = "ok";
    } catch (error) {
      body.status = "degraded";
      body.databaseCheck = error instanceof Error ? error.message : "failed";
      return Response.json(body, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }

  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
