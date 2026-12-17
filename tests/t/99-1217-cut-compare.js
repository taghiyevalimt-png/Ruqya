// 17.12 (three-way bug hunt; owner: «делай как сам считаешь правильным»). «Bu həftə» / «Bu ay» compare with the period
// before cut to the same number of days («eyni sayda gün»). A hand-typed correction of last week's «Yazdı» is a number of
// the WHOLE week, and it was compared with these few days (↓ 95% «Keçən dövr: 20» against 2 real ones). Now the cut
// comparison counts the bookings of those days; the period's own page still shows the corrected number.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  for (const withEdit of [false, true]) {
    const db = L.seed(); db.appts = [];
    const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R1, duration: 60, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", status: "wait", created_by: L.AGENT, name: "P", phone: "050 111 22 33", hold_until: null, booked_at: null, updated_at: "2026-12-14T06:00:00Z" }, o));
    ["2026-12-05T08:00:00Z", "2026-12-05T09:00:00Z"].forEach((c, i) => mk({ date: "2026-12-05", time: "1" + i + ":00", created_at: c }));
    ["2026-12-10T08:00:00Z", "2026-12-10T09:00:00Z", "2026-12-10T10:00:00Z"].forEach((c, i) => mk({ date: "2026-12-10", time: "1" + i + ":00", created_at: c }));
    mk({ date: "2026-12-14", time: "10:00", created_at: "2026-12-14T06:00:00Z" });
    if (withEdit) db.stat_edits.push({ id: L.uuid(), kind: "sales", per: "week", period_start: "2026-12-04", agent_id: L.AGENT, col: "a", value: 20, updated_by: L.OWNER, updated_at: "2026-12-11T06:00:00Z" });
    const s = await L.open(L.OWNER, { db, clock: "2026-12-16T08:00:00Z", viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await L.goSec(p, "cweek"); await p.waitForTimeout(600);
      const t = await p.evaluate(() => { const d = [...document.querySelectorAll("#main .pertot > div")][0]; const x = d && d.querySelector(".dlt"); return d ? d.textContent.replace(/\s+/g, " ") + " | " + (x ? x.getAttribute("title") || x.getAttribute("aria-label") || "" : "") : ""; });
      check(/50%/.test(t) && !/95%/.test(t), (withEdit ? "with" : "without") + " a correction of last week: compared with the 2 of the same days: " + t);
      if (withEdit) { await L.goSec(p, "week"); await p.waitForTimeout(500);
        const lw = await p.evaluate(() => document.getElementById("main").innerText);
        check(/20/.test(lw), "last week's own page still shows the corrected 20"); }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
