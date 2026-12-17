// 17.12 (3) (S-05 / A6-R4): the Supabase library in vendor/ was supabase-js 2.45.4 with auth-js 2.65.0, which has the
// advisory GHSA-8r88-6cj9-9fh5 (admin calls took any text as a user id: a path like «../x» reached another server
// address). Now supabase-js 2.84.0 (auth-js 2.84.0, fixed since 2.70.0) — the newest release whose ready-made browser
// build still needs only what 2.45.4 needed (ES2017, no optional chaining / ??; 2.86+ need ES2020). Checked here:
// (1) the page loads the new file and the file is that release; (2) the advisory is closed (a non-UUID id is refused
// before any request); (3) the build is still ES2017 and uses no newer built-ins; (4) Promise#finally, which 2.84 uses
// when a live channel is closed, works on a browser without it (WebView before Chrome 63: the page adds it);
// (5) the app's own patches still work with the new library: A6-01 (a 5xx of the sign-in server keeps the session) and
// the 13.12 lock (a stuck browser lock does not stop saving) — both are needed with 2.84 too (checked by removing them).
const fs = require("fs"), path = require("path"), acorn = require("acorn");
const L = require("../lib");
const { check } = L;
const ver = (v) => v.split(".").map(Number), ge = (a, b) => { a = ver(a); b = ver(b); for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]; return true; };
module.exports = async () => {
  const root = path.join(__dirname, "../..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const tags = [...html.matchAll(/<script src="(vendor\/supabase-([0-9.]+)\.js)"><\/script>/g)];
  check(tags.length === 1, "the page loads one vendored Supabase library: " + tags.length);
  const [, file, tagVer] = tags[0];
  check(ge(tagVer, "2.50.0"), "supabase-js is 2.50.0 or newer (auth-js with the GHSA-8r88-6cj9-9fh5 fix): " + tagVer);
  const src = fs.readFileSync(path.join(root, file), "utf8");
  check(src.includes('version="' + tagVer + '"'), "the file " + file + " really is supabase-js " + tagVer);
  check(/@supabase\/auth-js: Expected parameter to be UUID but is not/.test(src), "auth-js checks user / factor ids (the advisory's fix)");
  check(fs.readdirSync(path.join(root, "vendor")).filter((f) => /^supabase-.*\.js$/.test(f)).length === 1, "no old copy of the library is left in vendor/");
  // (3) the same browser floor as 2.45.4
  try { acorn.parse(src, { ecmaVersion: 2017 }); } catch (e) { throw new Error("FAIL: the library needs more than ES2017 (older Android WebViews): " + e.message); }
  const newer = ["Object.fromEntries", "structuredClone", ".replaceAll(", "Object.hasOwn", "AbortSignal.timeout", ".flatMap(", "Promise.allSettled", "Promise.any"].filter((x) => src.includes(x));
  check(!newer.length, "no built-ins newer than the old library's: " + newer.join(", "));

  // (2), (4): in the page, with Promise#finally removed before anything runs (as on Chrome < 63)
  const s = await L.open(L.AGENT, { db: L.seed(), rt: true, init: [() => { try { delete Promise.prototype.finally; } catch (e) {} }] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    check(s.ctl.rtJoined, "the live line joins with the new library");
    s.ctl.log.length = 0;
    const adm = await p.evaluate(() => {
      const c = window.supabase.createClient("https://ldkhdeehrrajvgrtieal.supabase.co", "sb_publishable_x", { auth: { persistSession: false, autoRefreshToken: false } });
      return c.auth.admin.getUserById("../../rest/v1/appts").then((r) => ({ err: r.error ? String(r.error.message) : null }), (e) => ({ err: "thrown: " + e.message }));
    });
    check(adm.err && /UUID/i.test(adm.err), "a non-UUID user id is refused by the library: " + JSON.stringify(adm));
    check(!s.ctl.log.some((l) => /admin|rest\/v1\/appts/.test(l)), "and no request went out for it: " + s.ctl.log.join(" | "));
    const fin = await p.evaluate(() => {
      const c = window.supabase.createClient("https://ldkhdeehrrajvgrtieal.supabase.co", "sb_publishable_x", { auth: { persistSession: false, autoRefreshToken: false } });
      const ch = c.channel("t-finally").subscribe();
      return new Promise((res) => setTimeout(res, 800)).then(() => c.removeChannel(ch)).then((r) => "closed:" + r, (e) => "error: " + e.message);
    });
    check(/^closed:/.test(fin), "a live channel closes on a browser without Promise#finally: " + fin);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // (5) the app's patches with the new library
  await require("./99-a6-01-auth500.js")();
  await require("./99-1213-stuck-lock.js")();
};
