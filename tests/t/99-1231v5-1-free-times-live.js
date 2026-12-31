// 31.12: «Ən yaxın boş vaxtlar» in an open booking form stood still: an hour a colleague took meanwhile, an hour already past and, over
// midnight, «sabah» of a day that had become today were still offered to be tapped (and told to the client).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0]; db.appts = [Object.assign({}, a, { date: "2026-12-28", created_at: "2026-12-28T08:00:00Z", updated_at: "2026-12-28T08:00:00Z" })];
  const run = async (clock, f) => { const s = await L.open(L.OWNER, { db: JSON.parse(JSON.stringify(db)), rt: true, clock }), p = s.page; p.setDefaultTimeout(15000);
    try { await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500); for (let i = 0; i < 60 && !s.ctl.rtJoined; i++) await p.waitForTimeout(100);
      await p.click("#fab"); await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Yeni Pasiyent"); await p.click('#sheet [data-act="free-find"]'); await p.locator('#f-free [data-act="free-pick"]').first().waitFor();
      await f(s, p, () => p.evaluate(() => [].map.call(document.querySelectorAll("#f-free .chip"), (x) => x.textContent + "|" + x.dataset.d)));
      check(await p.inputValue("#f-name") === "Yeni Pasiyent", "what was typed stays"); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); } };
  // a colleague's booking, then the clock
  await run("2026-12-30T10:01:00Z", async (s, p, chips) => {   // 14:01 in Baku
    const c0 = await chips(); check(c0.some((x) => /^bugün, 15:00/.test(x)), "15:00 is offered first: " + c0);
    const n = Object.assign({}, a, { id: L.uuid(), reader_id: L.R1, name: "Yeni Yazılan", phone: "050 234 56 78", date: "2026-12-30", time: "15:00", duration: 60, created_by: L.AGENT, created_at: "2026-12-30T10:01:30Z", updated_at: "2026-12-30T10:01:30Z" });
    s.db.appts.push(n); s.ctl.rt("INSERT", "appts", n, null); await p.waitForTimeout(1500);
    const c1 = await chips(); check(!c1.some((x) => /^bugün, 15:/.test(x)) && c1.length, "taken by a colleague — no longer offered: " + c1);
    check(c1.some((x) => /^bugün, 16:00/.test(x)), "16:00 is: " + c1);
    await p.clock.runFor(2 * 3600000); await p.waitForTimeout(400);
    const c2 = await chips(); check(!c2.some((x) => /^bugün, 16:/.test(x)) && c2.length, "two hours later 16:00 is past: " + c2);
    await p.locator("#f-free .chip").first().click(); await p.clock.runFor(120000); await p.waitForTimeout(200);
    check(/^Seçildi/.test(await p.textContent("#f-free")), "a chosen time is not turned back into the list");
  });
  // over the New Year midnight
  await run("2026-12-31T19:57:00Z", async (s, p, chips) => {
    const c0 = await chips(); check(c0.some((x) => /^sabah, .*2027-01-01$/.test(x)), "before midnight 1 January is «sabah»: " + c0);
    await p.clock.runFor(300000); await p.waitForTimeout(400);
    const c1 = await chips(); check(c1.some((x) => /^bugün, .*2027-01-01$/.test(x)) && !c1.some((x) => /^sabah, .*2027-01-01$/.test(x)), "after midnight it is «bugün»: " + c1);
  });
};
