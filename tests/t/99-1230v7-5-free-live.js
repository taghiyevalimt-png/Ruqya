// 30.12: «Kim boşdur» left open: neither a colleague's new booking nor the clock changed it: «İndi boşdur · + 14:00» stood there for a
// specialist already taken, and an hour later the window still said 14:01.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0]; db.appts = [Object.assign({}, a, { date: "2026-12-28", created_at: "2026-12-28T08:00:00Z", updated_at: "2026-12-28T08:00:00Z" })];
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-30T10:01:00Z" });   // 14:01 in Baku
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    for (let i = 0; i < 60 && !s.ctl.rtJoined; i++) await p.waitForTimeout(100);
    await p.click('#tabs [data-tab="day"]'); await p.locator('[data-act="free"]').first().click(); await p.locator("#sheet .freel").first().waitFor();
    const row = () => p.evaluate(() => { const b = [].filter.call(document.querySelectorAll("#sheet .freeb"), (x) => /Əli/.test(x.textContent))[0]; return b ? b.className + " " + b.textContent : "—"; });
    check(/f-free/.test(await row()), "free first: " + (await row()));
    const n = Object.assign({}, a, { id: L.uuid(), reader_id: L.R1, name: "Yeni Yazılan", phone: "050 234 56 78", date: "2026-12-30", time: "14:00", duration: 90, status: "wait", created_by: L.AGENT, created_at: "2026-12-30T10:01:30Z", updated_at: "2026-12-30T10:01:30Z" });
    db.appts.push(n); s.ctl.rt("INSERT", "appts", n, null); await p.waitForTimeout(1500);
    check(/f-busy/.test(await row()), "a colleague's booking now: he is busy in the open window: " + (await row()));
    const h0 = await p.textContent("#sheet h2"); await p.clock.runFor(600000); await p.waitForTimeout(400);
    const h1 = await p.textContent("#sheet h2"); check(/14:0/.test(h0) && /14:1/.test(h1), "the window's clock goes on: " + h0 + " → " + h1);
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
