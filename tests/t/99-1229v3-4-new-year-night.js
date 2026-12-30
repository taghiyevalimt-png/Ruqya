// 29.12 (time and dates): the app open over the New Year's night, 23:50 → 00:10, in a phone of another time zone too: the day, the
// weekly break, a reserve that runs out at 00:05, a session to midnight, «Dünən», this/last week and month, «Bu gün» of the
// statistics, the month window, the reminder for «sabah» / «bugün».
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const timezoneId of ["Asia/Baku", "America/Los_Angeles"]) {
    const db = L.seed(), z = db.appts[0], mk = (o) => Object.assign({}, z, { id: L.uuid(), created_by: L.AGENT, created_at: "2026-12-30T08:00:00Z", updated_at: "2026-12-30T08:00:00Z", duration: 60 }, o);
    db.appts = [mk({ name: "Axırıncı", date: "2026-12-31", time: "23:00", phone: "050 234 56 01" }), mk({ name: "Birinci", date: "2027-01-01", time: "10:00", phone: "050 234 56 02" }),
      mk({ name: "Rezervli", date: "2027-01-03", time: "12:00", status: "hold", hold_until: "2026-12-31T20:05:00Z", phone: "050 234 56 03" }),
      mk({ name: "Ləğvli", date: "2027-01-01", time: "12:00", status: "cancel", phone: "050 234 56 04" })];
    db.breaks = [{ id: L.uuid(), title: "Cümə namazı", start_time: "13:00", end_time: "14:00", reader_id: null, days: [5], date_from: "2026-12-04", date_to: null, skip: null, mday: null, created_at: "2026-12-01T00:00:00Z" }];
    const s = await L.open(L.OWNER, { db, timezoneId, clock: "2026-12-31T19:50:00Z" }), t = timezoneId + ": ";
    try {
      const p = s.page; p.setDefaultTimeout(8000); const run = (x) => p.clock.runFor(x), day = (d) => p.evaluate((d) => window.ruqyaOpen(d, false), d).then(() => run(700));
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
      const top = () => p.evaluate(() => document.querySelector("#top .daynav").textContent), cal = () => p.evaluate(() => document.querySelector("#cal").textContent);
      check(/31 dekabr/.test(await top()) && !/2026/.test(await top()), t + "31 December: " + await top());
      await day("2027-01-01"); check(/1 yanvar/.test(await top()) && /2027-ci il/.test(await top()), t + "tomorrow has its year: " + await top());
      check(/Cümə namazı/.test(await cal()) && /Birinci/.test(await cal()) && !/Ləğvli/.test(await cal()), t + "1 January is drawn");
      await day("2027-01-03"); check(/Rezervli/.test(await cal()), t + "the reserve stands at 23:50");
      await run(16 * 60000);
      check(!/Rezervli/.test(await cal()), t + "and is gone at 00:06");
      check(!/202/.test(await top()), t + "3 January has no year now: " + await top());
      await day("2027-01-01"); check(await p.locator('#top .label.istoday').count() === 1, t + "1 January is today");
      await day("2026-12-31"); check(/2026-cı il/.test(await top()), t + "31 December has its year: " + await top());
      await p.click("#top .label"); await run(600); const m = await p.textContent("#sheet"); check(/Dekabr 2026/.test(m) && /Bugün/.test(m), t + "month window: " + m.slice(0, 60));
      await p.click('#sheet [data-act="m-shift"][data-n="1"]'); await run(300); check(/Yanvar 2027/.test(await p.textContent("#sheet")), t + "› December → January 2027");
      await p.click('#sheet [data-act="close"]'); await run(600);
      await p.click('#tabs [data-tab="stats"]'); await run(800);
      const main = async (sec) => { await p.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await run(800); return (await p.textContent("#main")).replace(/\s+/g, " "); };
      let x = await main("today"); check(/1 yanvar/.test(x), t + "statistics «Bugün»: " + x.slice(0, 80));
      await p.click('#main [data-act="st-tday"][data-n="-1"]'); await run(600); x = (await p.textContent("#main")).replace(/\s+/g, " "); check(/Dünən/.test(x) && /31 dekabr/.test(x), t + "«Dünən»: " + x.slice(0, 80));
      x = await main("cweek"); check(/26 dekabr – 1 yanvar 2027/.test(x), t + "this week: " + x.slice(0, 120));
      x = await main("cmonth"); check(/Yanvar 2027/.test(x) && /1 yanvar – 31 yanvar 2027/.test(x), t + "this month: " + x.slice(0, 120));
      await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await run(600); x = (await p.textContent("#main")).replace(/\s+/g, " "); check(/Dekabr 2026/.test(x) && /1 dekabr – 31 dekabr 2026/.test(x), t + "last month: " + x.slice(0, 120));
      check(!s.errors.length, t + "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
};
