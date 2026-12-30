// 22.12: Statistika → Qeydiyyat, an older period whose one request failed stayed on «Köhnə məlumatlar yüklənir…» with zeros.
const { open, check, OWNER, AGENT, seed, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(); db.registrations = [{ id: uuid(), phone: "050 111 22 33", created_by: AGENT, created_at: "2026-12-03T08:00:00Z" }, { id: uuid(), phone: "050 111 22 44", created_by: AGENT, created_at: "2027-02-21T08:00:00Z" }];
  const s = await open(OWNER, { db, rt: true, clock: "2027-02-22T10:00:00Z" });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
    let bad = true, old = 0, late = 0;
    await p.route("**/rest/v1/registrations*", async (r) => { const u = decodeURIComponent(r.request().url());
      if (/2026-11-30T20/.test(u)) { old++; if (!bad) late++; if (bad) return r.abort("connectionreset"); } return r.fallback(); });
    await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="reg"]'); await p.waitForTimeout(300);
    await p.click('[data-act="st-per"][data-id="cmonth"]'); await p.waitForTimeout(200);
    await p.click('[data-act="st-mnav"][data-n="-1"]'); await p.waitForTimeout(300); await p.click('[data-act="st-mnav"][data-n="-1"]');
    await p.waitForTimeout(6000); bad = false;   // the network is back
    for (let i = 0; i < 40; i++) { await p.clock.runFor(10000); await p.waitForTimeout(60); if (late) { console.log("first retry after s:", (i + 1) * 10, "rtDown?", s.ctl.rtConn); break; } if (i === 5) { await p.click("[data-act=\"st-mnav\"][data-n=\"1\"]"); await p.waitForTimeout(300); await p.click("[data-act=\"st-mnav\"][data-n=\"-1\"]"); await p.waitForTimeout(800); console.log("reopened after 60 s: asked again", late); } }
    await p.click('[data-act="st-mnav"][data-n="1"]'); await p.waitForTimeout(300); await p.click('[data-act="st-mnav"][data-n="-1"]'); await p.waitForTimeout(1500);
    const t = await p.evaluate(() => document.querySelector("#main").innerText.replace(/\s+/g, " ").slice(0, 300));
    check(old > 0 && late > 0, "the older period was asked for, and again after the network came back: " + old + " " + late);   // 31.12
    check(!/Köhnə məlumatlar yüklənir/.test(t), "still «yüklənir» 6 minutes after the network came back");
  } finally { await s.close(); }
};
