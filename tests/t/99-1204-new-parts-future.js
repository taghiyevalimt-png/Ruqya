// 04.12 (third pass, «errors that may come in the future»): the parts added on 03.12 — «Ləğv olunanlar» with all the
// older cancelled bookings, the filter with the two-year links, the small table with «Kopyala»/«Ayrıca», the gold
// «Satış edildi» and the silver block — opened years ahead and at the hard moments (Baku midnight of the new year, the
// leap day, far ahead), with bookings spread over the two years before: no page errors, everything shown.
const { open, check, seed, uuid, OWNER, AGENT, R1, R2 } = require("../lib");
const day = (t, n) => { const d = new Date(Date.parse(t) + 4 * 3600e3 + n * 864e5); return d.toISOString().slice(0, 10); };
module.exports = async () => {
  for (const clock of ["2026-12-31T20:01:00Z", "2027-01-01T08:00:00Z", "2028-02-29T08:00:00Z", "2031-06-15T08:00:00Z"]) {
    const db = seed(), now = new Date(clock).toISOString();
    for (let i = 0; i < 60; i++) db.appts.push({ id: uuid(), reader_id: i % 2 ? R1 : R2, date: day(clock, -i * 12), time: "10:00", duration: 90, name: "Ləğv " + i, phone: "050 3" + String(i).padStart(6, "0"), price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: i % 4, created_by: i % 3 ? AGENT : OWNER, created_at: now, updated_at: now });
    db.appts.push({ id: uuid(), reader_id: R1, date: day(clock, 0), time: "09:00", duration: 90, name: "Satış Bu Gün", phone: "050 4000001", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 3, created_by: AGENT, created_at: now, updated_at: now });
    const s = await open(OWNER, { db, clock });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
      check(await p.locator("#cal .ev.silv").count() === 1, clock + ": the silver block");
      await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(1500);
      const t = await p.textContent("#plist");
      // bookings up to 800 days back are counted (the oldest ones of the 60 go 708 days back)
      // 19.12 (owner 18:26): the 15 old «Satış edildi» (follow 3) and today's are not cancellations any more → 45
      check(/Cəmi 45 ləğv olunan qəbul/.test(t) && !/Satış Bu Gün/.test(t), clock + ": all cancelled: " + (t.match(/Cəmi \d+[^.]*/) || [""])[0]);
      check(await p.locator("#plist .card.sold").count() === 0 && await p.locator("#plist .cstat tbody tr").count() >= 2, clock + ": no gold (sold) cards, the small table");
      await p.click('[data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips"); await p.click('#sheet [data-act="pf-tog"][data-g="l"][data-id="3"]'); await p.click('#sheet .btns [data-act="close"]'); await p.waitForTimeout(500);
      const n3 = await p.locator("#plist .card").count();
      check(n3 === 0 && /Filtrə uyğun heç nə yoxdur/.test(await p.textContent("#plist")), clock + ": level ✅✅✅ — every ✅✅✅ here is «Satış edildi», none left in the list: " + n3);
      await p.click('#main [data-act="pf-clear"]'); await p.waitForTimeout(300);
      for (const sec of ["all", "lost", "conf"]) { await p.click('[data-act="p-sec"][data-id="' + sec + '"]'); await p.waitForTimeout(400); }
      await p.click('[data-act="p-sec"][data-id="all"]'); await p.click('[data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips");
      await p.click('#sheet [data-act="pf-tog"][data-g="r"][data-id="' + R2 + '"]'); await p.click('#sheet .btns [data-act="close"]'); await p.waitForTimeout(1200);
      { const nm = await p.$$eval("#plist .prow .open > b", (x) => [...new Set(x.map((e) => e.textContent.trim()))]); check(nm.includes("Ləğv 0") && nm.includes("Ləğv 58") && !nm.includes("Ləğv 1") && !nm.includes("Ləğv 59"), clock + ": the specialist filter over two years (oldest included): " + nm.slice(0, 6).join(", ") + " … " + nm.length); }
      await p.click('#main [data-act="pf-clear"]');
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500);
      if (await p.locator('#main [data-act="st-copy-one"]').count()) { await p.click('#main [data-act="st-copy-one"] >> nth=0'); await p.waitForSelector("#sheet .onelist, #sheet .empty"); await p.click('#sheet [data-act="close"]'); }
      check(!s.errors.length, clock + ": no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
