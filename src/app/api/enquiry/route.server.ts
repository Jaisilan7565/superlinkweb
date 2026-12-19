import { clientIp, processEnquiry } from "@/lib/enquiry";

/**
 * POST /api/enquiry: where the static copy of the site (FTP host) sends its
 * contact and booking forms. Only origins in ALLOWED_ORIGINS may call it from
 * a browser (comma-separated, e.g. "https://superlinkit.com,https://www.superlinkit.com").
 */
function allowedOrigin(origin: string | null) {
  if (!origin) return null;
  const list = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
  return list.includes(origin) ? origin : null;
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = allowedOrigin(origin);
  if (!allowed) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(request.headers.get("origin")) });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const cors = corsHeaders(origin);
  // A browser on another site: refuse. (Requests with no Origin, such as the
  // site on its own domain, are allowed.)
  if (origin && !allowedOrigin(origin) && origin !== new URL(request.url).origin) {
    return Response.json({ ok: false, error: "This website is not allowed to send enquiries here." }, { status: 403, headers: cors });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ ok: false, error: "The enquiry could not be read." }, { status: 400, headers: cors });
  }

  const result = await processEnquiry(form, clientIp(request.headers));
  return Response.json(result, { status: result.ok ? 200 : 422, headers: cors });
}
