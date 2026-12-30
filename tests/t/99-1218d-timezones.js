// 18.12 (round 7, time zones / year end / wrong clock): everything is shown on Baku time whatever the phone's zone.
// Found and fixed:
// 1) the admin's error lists («Xəta jurnalı (bu telefon)», «Bütün telefonların xətaları») showed the stored UTC time —
//    4 hours off Baku (an error at 23:20 on 31.12 in Baku stood as «19:20»);
// 2) «×» on one's own registration (allowed by the server for a day after created_at) went by the phone's own clock,
//    not the server's (skew): a phone a day ahead never showed it for a registration just written.
// Also checked here (already right): the day, «Bu həftə» (Fri–Thu) and «Bu ay» (calendar month since 31.12) at 23:30 / 00:30
// Baku across the year end, on phones in New York, UTC and Tehran.
const L = require("../lib");
const { check } = L;
const txt = (p) => p.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
module.exports = async () => {
  // 19.12: weeks are Saturday–Friday — 31.12 and 01.01 are in the week 26.12–01.01
  // 1) + year end: 23:30 on 31.12.2026 in Baku is 14:30 in New York, 19:30 UTC, 23:00 in Tehran
  for (const [ck, day, week, month] of [["2026-12-31T19:30:00Z", "2026-12-31", "26 dekabr – 1 yanvar 2027", "1 dekabr – 31 dekabr 2026"], ["2026-12-31T20:30:00Z", "2027-01-01", "26 dekabr – 1 yanvar 2027", "1 yanvar – 31 yanvar 2027"]]) {
    for (const tz of ["America/New_York", "UTC", "Asia/Tehran"]) {
      const db = L.seed();
      db.app_errors.push({ id: 901, at: "2026-12-31T19:20:00.123456+00:00", uid: L.OWNER, v: "20261231", m: "boom-tz", s: "", tab: "day", ua: "x" });
      const s = await L.open(L.OWNER, { db, clock: ck, timezoneId: tz, init: [() => { try { localStorage.setItem("ruqya.errlog", JSON.stringify([{ t: "2026-12-31T19:25:07.000Z", v: "1", m: "local-tz", sent: 1, f: 1 }])); } catch (e) {} }, null] });
      try {
        const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
        const d = await p.evaluate(() => { const l = document.querySelector("#top .daynav .label"); return l && l.getAttribute("data-d"); });
        check(d === day, tz + " " + ck + ": the day is Baku's " + day + ": " + d);
        await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(300);
        check((await txt(p)).indexOf(week) >= 0, tz + ": «Bu həftə» " + week);
        await p.click('#top [data-act="st-sec"][data-id="cmonth"]'); await p.waitForTimeout(300);
        check((await txt(p)).indexOf(month) >= 0, tz + ": «Bu ay» " + month);
        if (ck === "2026-12-31T19:30:00Z") {
          await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="acc"]'); await p.waitForTimeout(300);
          const loc = await p.evaluate(() => { const e = document.querySelector(".errlog"); return e ? e.innerText : ""; });
          check(/2026-12-31 23:25:07/.test(loc), tz + ": this phone's error list on Baku time (23:25:07): " + loc.slice(0, 80));
          await p.locator('[data-act="errs-all"]').first().click(); await p.waitForTimeout(1000);
          const all = await p.evaluate(() => { const e = document.querySelector(".errs-all"); return e ? e.innerText : ""; });
          check(/2026-12-31 23:20/.test(all) && !/19:20/.test(all), tz + ": all phones' errors on Baku time (23:20): " + all.slice(0, 80));
        }
        check(!s.errors.length, tz + ": no page errors: " + s.errors.join(" | "));
      } finally { await s.close(); }
    }
  }
  // 2) a phone clock a day ahead (the server's Date header says the truth): one's own registration of an hour ago
  //    can still be deleted
  const real = Date.parse("2026-12-18T08:00:00Z"), db = L.seed();
  db.registrations.push({ id: L.uuid(), phone: "+994501234567", created_by: L.AGENT, created_at: new Date(real - 3600e3).toISOString() });
  const s = await L.open(L.AGENT, { db, clock: new Date(real + 864e5).toISOString(), timezoneId: "Europe/Moscow" });
  try {
    const p = s.page;
    await s.context.route("**/version.txt*", (r) => r.fulfill({ status: 200, body: "1", headers: { date: new Date(real).toUTCString() } }));
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
    const d = await p.evaluate(() => { const l = document.querySelector("#top .daynav .label"); return l && l.getAttribute("data-d"); });
    check(d === "2026-12-18", "the wrong clock is corrected by the server's: today is 18.12: " + d);
    await p.click('#tabs [data-tab="reg"]'); await p.waitForTimeout(800);
    const n = await p.locator(".regdel").count();
    check(n === 1, "«×» on one's own registration of an hour ago (server time), phone a day ahead: " + n);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
