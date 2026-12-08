// 08.12 (owner, queue item 18): the break repeat «Hər ay, N tarixində» is removed (never used: 0 of 36 breaks). The new-
// break form's «Təkrar» offers one day, every day, every week, weekdays and chosen days only; a break kept that way
// (made in an older version) still shows on its day and still blocks bookings at its time.
const { open, check, OWNER, R1, seed, bakuToday } = require("../lib");
module.exports = async () => {
  for (const lang of ["", "ru"]) {
    const db = seed(), t = bakuToday(), now = new Date().toISOString(), md = +t.slice(8, 10);
    db.breaks = [{ id: "d8000000-0000-4000-8000-000000000001", title: "Aylıq", start_time: "15:00", end_time: "16:00", reader_id: R1, days: null, date_from: "2026-01-01", date_to: null, skip: null, mday: md, created_at: now }];
    const s = await open(OWNER, { db, lang });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      check(await p.locator("#cal .brk", { hasText: "Aylıq" }).count() >= 1, lang + ": a kept monthly break still shows on its day");
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.waitForTimeout(300);
      await p.click('[data-act="new-break"]'); await p.locator("#b-rep").waitFor();
      const o = await p.$$eval("#b-rep option", (x) => x.map((e) => e.value));
      check(JSON.stringify(o) === JSON.stringify(["none", "day", "week", "wdays", "custom"]), lang + ": «Təkrar» has no «every month»: " + o);
      await p.click('[data-act="close"]'); await p.waitForTimeout(300);
      await p.click('#tabs [data-tab="day"]'); await p.click("#fab"); await p.locator("#f-reader").waitFor();
      await p.selectOption("#f-reader", R1); await p.fill("#f-name", "Aylıq Sınaq"); await p.fill("#f-phone", "050 333 22 11"); await p.fill("#f-time", "15:00");
      await p.click('[data-act="save-appt"]'); await p.waitForTimeout(700);
      check(!s.db.appts.some((a) => a.name === "Aylıq Sınaq"), lang + ": the kept monthly break still blocks its time");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
