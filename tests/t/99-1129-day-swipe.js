// Owner 29.11 (second time): «в сто раз плавнее… как профессиональное приложение мирового уровня».
// 1) Days page like a feed: the calendar follows the finger, a long swipe slides to the next / previous day (the new
//    day slides in), a short one springs back, a vertical drag never changes the day, nothing stays moved.
// 2) Days already drawn come back as a ready picture (‹ ›, list ↔ calendar) — but never an old one: a change made on
//    another phone, or in this app, is on the day at once, in the same moment as the tap.
// 3) The date bar on 320 px: no «Bugün» (owner 29.11 evening), the date and the weekday whole.
const { open, check, OWNER, seed, bakuToday, uuid, R1 } = require("../lib");
module.exports = async () => {
  // ---- 1. swipes with a real finger (touch events)
  {
    const s = await open(OWNER, { db: seed(), touch: true, viewport: { width: 390, height: 760 } });
    try {
      const p = s.page, cdp = await p.context().newCDPSession(p);
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3000);
      const t = bakuToday(), add = (n) => { const x = new Date(t + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
      const tp = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
      const day = () => p.evaluate(() => document.getElementById("cal").dataset.d);
      const swipe = async (x0, x1, y0, y1, steps) => { await tp("touchStart", x0, y0); let mid = null;
        for (let i = 1; i <= steps; i++) { await tp("touchMove", x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await p.waitForTimeout(16); if (i === steps - 1) mid = await p.evaluate(() => document.getElementById("cal").style.transform); }
        await tp("touchEnd"); return mid; };
      check(await day() === t, "starts on today");
      const mid = await swipe(300, 110, 400, 404, 12);
      check(/translate3d\(-\d+px/.test(mid), "the calendar follows the finger to the left: " + mid);
      await p.waitForTimeout(700);
      check(await day() === add(1), "a long swipe to the left: the next day");
      check(await p.evaluate(() => { const c = document.getElementById("cal"); return !c.style.transform && getComputedStyle(c).opacity === "1" && !/\b(pg|pgout|pgback|inR|inL)\b/.test(c.className); }), "after the slide nothing stays moved or faded");
      await swipe(120, 175, 400, 401, 6); await p.waitForTimeout(500);
      check(await day() === add(1) && await p.evaluate(() => !document.getElementById("cal").style.transform), "a short swipe springs back, same day");
      await swipe(80, 330, 400, 404, 10); await p.waitForTimeout(700);
      check(await day() === t, "a long swipe to the right: back to today");
      await swipe(200, 220, 250, 520, 10); await p.waitForTimeout(500);
      check(await day() === t, "a vertical drag never changes the day");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---- 2. a ready picture is never an old one
  {
    const db = seed(), t = bakuToday(), now = new Date().toISOString();
    const add = (n) => { const x = new Date(t + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const tm = { ...db.appts[0], id: uuid(), date: add(1), time: "12:00", name: "Sabah Köhnə Ad", created_at: now, updated_at: now };
    db.appts.push(tm);
    const s = await open(OWNER, { db, clock: new Date().toISOString(), viewport: { width: 390, height: 760 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
      const idle = async (n) => { for (let i = 0; i < (n || 6); i++) { await p.clock.runFor(1000); await p.waitForTimeout(150); } };
      await idle(8);   // the neighbour days are drawn ahead
      // the tap and what the screen shows right after it (18.12 (c10): the tap first shows the pressed button — one frame —
      // and the day comes in the frame after it; never an old picture)
      const tapShift = (n) => p.evaluate((n) => new Promise((res) => { document.querySelector('[data-act="shift"][data-n="' + n + '"]').click(); requestAnimationFrame(() => setTimeout(() => { const c = document.getElementById("cal"); res({ d: c && c.dataset.d, txt: c ? c.textContent : "" }); }, 0)); }), n);
      let r = await tapShift(1);
      check(r.d === add(1) && /Sabah Köhnə Ad/.test(r.txt), "the next day is there at once: " + r.d);
      r = await tapShift(-1); check(r.d === t, "back to today at once");
      await idle(6);
      // changed on another phone while we look at today (the minute check brings it)
      tm.name = "Sabah Yeni Ad"; tm.updated_at = new Date(Date.now() + 10 * 60000).toISOString();
      await p.clock.runFor(61000); await p.waitForTimeout(800); await idle(3);
      r = await tapShift(1);
      check(r.d === add(1) && /Sabah Yeni Ad/.test(r.txt) && !/Sabah Köhnə Ad/.test(r.txt), "a change from another phone is on the day at the tap, not the old picture: " + r.txt.slice(0, 120));
      // changed here: rename the booking, go away and come back
      await p.click('#cal .ev[data-id="' + tm.id + '"]'); await idle(2);
      if (!(await p.locator("#f-name").count())) { await p.click('#sheet [data-act="edit-appt"]'); await idle(2); }
      await p.fill("#f-name", "Sabah Burada Dəyişdi"); await p.click('[data-act="save-appt"]'); await p.waitForTimeout(600); await idle(4);
      r = await tapShift(1); await idle(4); r = await tapShift(-1);
      check(r.d === add(1) && /Sabah Burada Dəyişdi/.test(r.txt) && !/Sabah Yeni Ad/.test(r.txt), "an edit made here is on the day when coming back: " + r.txt.slice(0, 120));
      // list ↔ calendar keep the same data
      await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(300);
      check(/Sabah Burada Dəyişdi/.test(await p.textContent("#main")), "the list shows the same day");
      await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(300);
      check(await p.evaluate(() => !!document.getElementById("cal")) && /Sabah Burada Dəyişdi/.test(await p.textContent("#cal")), "back to the calendar");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---- 3. the date bar on the smallest phones
  for (const lang of ["", "ru"]) {
    const s = await open(OWNER, { db: seed(), lang, viewport: { width: 320, height: 640 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
      await p.click('[data-act="shift"][data-n="1"]'); await p.waitForTimeout(500);
      // owner 29.11 evening: no «Bugün» at all on the bookings head (no button, no word); the date and weekday whole
      const r = await p.evaluate(() => { const wk = document.querySelector(".daynav .label .wk"), dt = document.querySelector(".daynav .label .dt");
        return { tdy: document.querySelectorAll("#top .tdy").length, bugun: /Bugün|Сегодня/.test(document.getElementById("top").textContent), wkCut: wk.scrollWidth > wk.clientWidth + 1, dtCut: dt.scrollWidth > dt.clientWidth + 1, wkFs: parseFloat(getComputedStyle(wk).fontSize) }; });
      const tag = "320 " + (lang || "az") + ": ";
      check(!r.tdy && !r.bugun, tag + "no «Bugün» on the head: " + JSON.stringify(r));
      check(!r.dtCut, tag + "the date is whole");
      check(!r.wkCut && r.wkFs >= 8.5, tag + "the weekday is whole and readable: " + JSON.stringify(r));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
