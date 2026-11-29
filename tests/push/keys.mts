// Runs supabase/functions/notify/index.ts under Node with a small Deno stand-in, twice: with the new secret key
// (SUPABASE_SECRET_KEYS) and with only the legacy one; prints the headers the function sent to the database.
import { readFileSync, writeFileSync, mkdtempSync, copyFileSync } from "node:fs";
import { join } from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
const here = new URL(".", import.meta.url).pathname, fn = join(here, "..", "..", "supabase", "functions", "notify");
const out: Record<string, unknown> = {};
for (const mode of ["new", "legacy", "broken", "refused"]) {
  const env: Record<string, string> = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "eyJlegacy.jwt.key" };
  if (mode === "new" || mode === "refused") env.SUPABASE_SECRET_KEYS = JSON.stringify({ default: "sb_secret_abc_123" });
  if (mode === "broken") env.SUPABASE_SECRET_KEYS = "not json";
  let handler: any = null; const seen: any[] = [];
  (globalThis as any).Deno = { env: { get: (k: string) => env[k] }, serve: (h: any) => { handler = h; } };
  (globalThis as any).fetch = async (u: string, o: any) => { seen.push({ u, h: o.headers }); if (mode === "refused" && !o.headers.Authorization) return new Response("{}", { status: 401 }); return new Response(JSON.stringify({ vapid: { public: "", private: "", subject: "" }, msgs: [] }), { status: 200 }); };
  const dir = mkdtempSync(join(tmpdir(), "nf-"));
  writeFileSync(join(dir, "index.ts"), readFileSync(join(fn, "index.ts"), "utf8").replace('"./webpush.ts"', '"./webpush.ts?' + mode + '"'));
  copyFileSync(join(fn, "webpush.ts"), join(dir, "webpush.ts"));
  await import(pathToFileURL(join(dir, "index.ts")).href);
  const res = await handler(new Request("https://x/", { method: "POST", headers: { "x-ruqya-cron": "s" } }));
  out[mode] = { status: res.status, body: await res.json(), headers: seen[0] && seen[0].h, last: seen[seen.length - 1] && seen[seen.length - 1].h, n: seen.length };
}
console.log(JSON.stringify(out));
