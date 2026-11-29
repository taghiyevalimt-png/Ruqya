// «notify» — called every minute by pg_cron (sql/2026-11-notify-cron.sql) with the header x-ruqya-cron, and at once
// when a booking is written (private.ruqya_notify_kick, sql/2026-11-instant-notify.sql).
// It asks the database what to send now (public.ruqya_notify_due checks the secret; each notice is claimed once),
// sends each message to the browser's push service (Web Push, encrypted), and forgets browsers that are gone.
// No secret lives here: the database holds the keys; this function only passes the header through.
import { send } from "./webpush.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
// 29.11 («errors that may come in the future»): Supabase ends the legacy service_role key at the end of 2026. The new
// secret key (SUPABASE_SECRET_KEYS, a JSON map, key «default») is used when the project has it; the legacy one only as
// a fallback. A new key is not a JWT: it goes on «apikey» only (on «Authorization: Bearer» it is refused as an invalid JWT).
function serverKey(): { key: string; legacy: boolean } {
  try {
    const m = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const k = m && (m["default"] || Object.values(m)[0]);
    if (typeof k === "string" && k) return { key: k, legacy: false };
  } catch (_) { /* not set: the legacy key */ }
  return { key: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "", legacy: true };
}
const SK = serverKey();

const LEGACY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const hdr = (k: string, legacy: boolean): Record<string, string> =>
  legacy ? { "apikey": k, "Authorization": "Bearer " + k, "Content-Type": "application/json" } : { "apikey": k, "Content-Type": "application/json" };
async function rpc(fn: string, args: Record<string, unknown>) {
  let r = await fetch(URL_ + "/rest/v1/rpc/" + fn, { method: "POST", headers: hdr(SK.key, SK.legacy), body: JSON.stringify(args) });
  // the new key refused (401/403) while the legacy one still works: use it, so a key change never stops the notices
  if ((r.status === 401 || r.status === 403) && !SK.legacy && LEGACY) {
    try { await r.text(); } catch (_) { /* drained */ }
    r = await fetch(URL_ + "/rest/v1/rpc/" + fn, { method: "POST", headers: hdr(LEGACY, true), body: JSON.stringify(args) });
  }
  const t = await r.text();
  if (!r.ok) throw new Error(fn + " " + r.status);
  return t ? JSON.parse(t) : null;
}

Deno.serve(async (req: Request) => {
  const secret = req.headers.get("x-ruqya-cron") || "";
  if (!secret) return new Response("no", { status: 401 });
  let due: { vapid: { public: string; private: string; subject: string }; msgs: Array<{ endpoint: string; p256dh: string; auth: string; title: string; body: string; tag: string; silent?: boolean }> };
  try { due = await rpc("ruqya_notify_due", { p_secret: secret }); }
  catch (_) { return new Response("no", { status: 401 }); }
  const gone: string[] = [];
  let ok = 0, fail = 0;
  await Promise.all(due.msgs.map(async (m) => {
    try {
      const st = await send(m, JSON.stringify({ title: m.title, body: m.body, tag: m.tag, silent: !!m.silent }), due.vapid);
      if (st === 404 || st === 410) gone.push(m.endpoint);
      else if (st >= 200 && st < 300) ok++;
      else fail++;
    } catch (_) { fail++; }
  }));
  if (gone.length) { try { await rpc("ruqya_push_gone", { p_secret: secret, p_endpoints: gone }); } catch (_) { /* next time */ } }
  return new Response(JSON.stringify({ sent: ok, failed: fail, gone: gone.length, key: SK.legacy ? "legacy" : "new" }), { headers: { "Content-Type": "application/json" } });
});
