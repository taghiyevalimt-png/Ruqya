// 02.01.2027: «Ləğv olunanlar»: the older cancelled bookings did not load on a weak line. «Yenidən cəhd edilir…» stood there, but nothing
// asked again while the list was simply being looked at; a chosen older week stayed empty.
const { open, check, seed, uuid, AGENT } = require("../lib");
module.exports = async () => {
  const db = seed(); db.appts.push({ ...db.appts[0], id: uuid(), date: "2026-11-10", status: "cancel", name: "Köhnə Ləğv", phone: "050 234 56 71", created_at: "2026-11-02T08:00:00Z", updated_at: "2026-11-02T08:00:00Z" });
  const s = await open(AGENT, { db, clock: "2027-02-11T09:00:00Z" }), p = s.page, w = (n) => p.waitForTimeout(n); p.setDefaultTimeout(15000); let bad = true, n = 0;
  const list = () => p.evaluate(() => document.querySelector("#plist").textContent), min = async (k) => { for (let i = 0; i < k; i++) { await p.clock.fastForward(20000); await w(350); } };
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await w(2000); await p.route("**/rest/v1/appts*status=in*", async (r) => { n++; if (bad) return r.abort(); await r.fallback(); });
    await p.click('#tabs [data-tab="patients"]'); await w(1000); await p.evaluate(() => document.querySelector('#main [data-act="p-sec"][data-id="cancel"]').click()); await w(1000);
    check(n === 1 && /Yenidən cəhd edilir/.test(await list()), "failed, and said so: " + n); await min(4); check(n === 2, "asked again after a minute, once: " + n);
    bad = false; await min(4); check(/Köhnə Ləğv/.test(await list()) && !/Yenidən cəhd/.test(await list()), "the line is back: the old one is in the list"); const k = n; await min(6); check(n === k, "and no more is asked: " + [k, n]);
    check(!s.errors.length, "page errors: " + s.errors);
  } finally { await s.close(); }
};
