// 18.12 (c5, old phones: start-up). The logo's minimum second (owner 08.12: «about 1 s», the animation plays in full)
// counted from the start of the app's script — on an old phone that is 2–4 s after the logo appeared (the page and the
// database library are still coming in), so the saved bookings, drawn and ready, waited one more full second behind
// the logo. Now the second counts from the logo's first paint (paint timing); the fonts' 0.35 s no longer adds to it.
const fs = require("fs");
const path = require("path");
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const src = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  check(/getEntriesByName\("first-contentful-paint"\)/.test(src), "structure: the logo's time is taken from its first paint");
  check(!/var wait=Math\.max\(0,1000-\(Date\.now\(\)-READY0\)\)/.test(src), "structure: the 1 s is not fixed before the fonts' wait");
  const s = await L.open(L.OWNER, { db: L.seed() });
  try {
    const p = s.page;
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    await p.waitForFunction(() => !!localStorage.getItem("ruqya.cache.v1"), null, { timeout: 30000, polling: 250 }).catch(() => {});
    check(await p.evaluate(() => !!localStorage.getItem("ruqya.cache.v1")), "a saved copy is on the phone");
    // a slow network: the database library comes 1.5 s late (the logo is on the screen meanwhile)
    await p.route("**/vendor/supabase-2.84.0.js*", async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
    await p.addInitScript(() => {
      const m = window.__st = {}, t = () => performance.now();
      new MutationObserver(() => {
        const tb = document.getElementById("tabs");
        if (m.tabs == null && tb && !tb.hidden) m.tabs = t();
        if (m.ready == null && /\bready\b/.test(document.documentElement.className)) m.ready = t();
      }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
    });
    await p.reload();
    await p.waitForFunction(() => window.__st && window.__st.ready != null, null, { timeout: 20000 });
    const r = await p.evaluate(() => { const e = performance.getEntriesByName("first-contentful-paint")[0]; return { fcp: e ? e.startTime : -1, tabs: window.__st.tabs, ready: window.__st.ready }; });
    check(r.fcp > 0 && r.tabs > r.fcp + 1000, "set-up: the logo was on the screen > 1 s before the saved bookings were drawn: " + JSON.stringify(r));
    check(r.ready - r.fcp >= 950, "the logo still stays at least 1 s: " + JSON.stringify(r));
    check(r.ready - r.tabs < 650, "the saved bookings are shown right after they are drawn (were held ~1 s more behind the logo): " + Math.round(r.ready - r.tabs) + " ms " + JSON.stringify(r));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
