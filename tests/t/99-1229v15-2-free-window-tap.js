// 29.12: a free window «+ 14:45–20:00» that starts after a session of 45 / 75 minutes: the half hours were counted from 14:45, so a tap
// just under the line 16:00 opened the form with 15:45 (and 16:35 → 16:15). It is the half hour of the axis under the finger, as
// everywhere else on the calendar; the start of the window itself is still offered at its top.
const L = require("../lib"), { check } = L;
const DAY = "2026-12-30", CLOCK = "2026-12-29T08:10:00Z";
module.exports = async () => {
  const db = L.seed(), now = "2026-12-28T08:00:00Z"; db.appts = [{ ...db.appts[0], reader_id: L.R1, date: DAY, time: "14:00", duration: 45, name: "Qısa Seans", phone: "050 234 56 78", created_at: now, updated_at: now }];
  db.app_settings = [{ id: "work", value: { r: { [L.R1]: { 3: ["10:00", "20:00"] } } } }];
  const s = await L.open(L.AGENT, { db, clock: CLOCK, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#cal").waitFor({ timeout: 20000 }); await p.waitForTimeout(1000);
    await p.click('#top [data-act="shift"][data-n="1"]'); await p.locator("#cal .freew").filter({ hasText: "14:45" }).waitFor({ timeout: 8000 }); await p.waitForTimeout(700);
    const tap = async (m) => {
      const q = await p.evaluate((mm) => { const c = document.querySelector("#cal"), a = [...c.querySelectorAll(".axis span")], y = (t) => { const e = a.find((x) => x.textContent === t); return parseFloat(e.style.top); };
        const px = (y("09:00") - y("08:00")) / 60; c.scrollTop = (mm - 480) * px - 150; const r = c.querySelector(".col").getBoundingClientRect(); return { x: r.left + 40, y: r.top + (mm - 480) * px }; }, m);
      await p.mouse.click(q.x, q.y); await p.locator("#f-name").waitFor(); await p.waitForTimeout(250);
      const v = await p.evaluate(() => document.getElementById("f-time").value); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(600); return v;
    };
    const out = []; for (const [m, want] of [[14 * 60 + 50, "14:45"], [16 * 60 + 4, "16:00"], [16 * 60 + 26, "16:00"], [16 * 60 + 35, "16:30"], [19 * 60 + 50, "19:30"], [11 * 60 + 4, "11:00"]]) { const g = await tap(m); if (g !== want) out.push("tap at " + Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0") + " → " + g + ", want " + want); }
    check(!out.length, out.join("; "));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
