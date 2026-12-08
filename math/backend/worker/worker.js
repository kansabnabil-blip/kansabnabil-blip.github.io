/**
 * Math library — Cloudflare Worker for the PDF files (stored in R2).
 *
 *   GET    /file/docs/<uuid>.pdf            -> anyone: read the PDF in the browser
 *   GET    /file/docs/<uuid>.pdf?dl=1&name= -> anyone: download it
 *   PUT    /file                            -> admin only: upload a PDF (body = the file)
 *   DELETE /file/docs/<uuid>.pdf            -> admin only: delete a PDF
 *
 * "Admin" is decided by Supabase: the request must carry the admin's
 * Supabase login token, and Supabase's is_admin() must answer true.
 *
 * Needs (Worker -> Settings):
 *   Binding  BUCKET            -> your R2 bucket
 *   Variable SUPABASE_URL      -> https://xxxx.supabase.co
 *   Variable SUPABASE_ANON_KEY -> the project's anon / publishable key
 *   Variable ALLOWED_ORIGINS   -> https://kansabnabil-blip.github.io
 *   Variable MAX_UPLOAD_MB     -> 50 (optional)
 */

const KEY_RE = /^docs\/[0-9a-f-]{36}\.pdf$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    try {
      if (url.pathname === "/" || url.pathname === "") {
        return json({ ok: true, service: "math-library-files" }, 200, cors);
      }
      if (url.pathname === "/file" && request.method === "PUT") {
        return await upload(request, env, cors);
      }
      if (url.pathname.startsWith("/file/")) {
        const key = decodeURIComponent(url.pathname.slice("/file/".length));
        if (!KEY_RE.test(key)) return json({ error: "bad file key" }, 400, cors);
        if (request.method === "GET" || request.method === "HEAD") return await serve(request, env, key, url, cors);
        if (request.method === "DELETE") return await remove(request, env, key, cors);
        return json({ error: "method not allowed" }, 405, cors);
      }
      return json({ error: "not found" }, 404, cors);
    } catch (err) {
      console.error(err);
      return json({ error: "server error" }, 500, cors);
    }
  },
};

/* ---------------- handlers ---------------- */

async function upload(request, env, cors) {
  const denied = await requireAdmin(request, env, cors);
  if (denied) return denied;

  const maxBytes = (parseInt(env.MAX_UPLOAD_MB, 10) || 50) * 1024 * 1024;
  const declared = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (declared > maxBytes) return json({ error: "file too large" }, 413, cors);

  const body = await request.arrayBuffer();
  if (body.byteLength === 0) return json({ error: "empty file" }, 400, cors);
  if (body.byteLength > maxBytes) return json({ error: "file too large" }, 413, cors);

  // Accept real PDFs only: they always start with "%PDF-".
  const head = new Uint8Array(body, 0, Math.min(5, body.byteLength));
  if (String.fromCharCode(...head) !== "%PDF-") return json({ error: "not a PDF" }, 415, cors);

  const key = `docs/${crypto.randomUUID()}.pdf`;
  await env.BUCKET.put(key, body, { httpMetadata: { contentType: "application/pdf" } });
  return json({ key, size: body.byteLength }, 201, cors);
}

async function serve(request, env, key, url, cors) {
  const obj = await env.BUCKET.get(key);
  if (!obj) return json({ error: "file not found" }, 404, cors);

  const download = url.searchParams.get("dl") === "1";
  const name = safeName(url.searchParams.get("name"));
  const headers = new Headers(cors);
  headers.set("Content-Type", "application/pdf");
  headers.set("Cache-Control", "public, max-age=86400");
  headers.set("ETag", obj.httpEtag);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set(
    "Content-Disposition",
    `${download ? "attachment" : "inline"}; filename="document.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`
  );
  if (obj.size != null) headers.set("Content-Length", String(obj.size));
  return new Response(request.method === "HEAD" ? null : obj.body, { status: 200, headers });
}

async function remove(request, env, key, cors) {
  const denied = await requireAdmin(request, env, cors);
  if (denied) return denied;
  await env.BUCKET.delete(key);
  return json({ ok: true }, 200, cors);
}

/* ---------------- helpers ---------------- */

// Returns a Response if the caller is NOT the admin, or null if they are.
async function requireAdmin(request, env, cors) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return json({ error: "login required" }, 401, cors);

  // Supabase checks the token itself and runs is_admin() as that user.
  const res = await fetch(`${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/rpc/is_admin`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  if (res.status === 401) return json({ error: "invalid or expired login" }, 401, cors);
  if (!res.ok) return json({ error: "auth check failed" }, 502, cors);
  const isAdmin = await res.json();
  return isAdmin === true ? null : json({ error: "admins only" }, 403, cors);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const h = {
    "Access-Control-Allow-Methods": "GET, HEAD, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function safeName(name) {
  let n = (name || "document").replace(/[\u0000-\u001f\\/:*?"<>|]+/g, " ").trim().slice(0, 150) || "document";
  if (!/\.pdf$/i.test(n)) n += ".pdf";
  return n;
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });
}
