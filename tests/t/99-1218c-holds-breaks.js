// 18.12 (round 6, reserves): «Rezervi ləğv et» sent hold_until = phone's now − 1 s. The app ignores a clock difference
// with the server below 90 s (setSkew), so on a phone running up to 90 s ahead that end was still in the SERVER's
// future: the server took it as a new end of a live reserve (sql/2026-12-17-hold-rules.sql, see
// 99-1218c-holds-breaks-db.js part 4) and kept the time blocked — the app said «vaxt boşaldı», and the next booking
// there was refused «Bu saat artıq tutulub». Now the end is sent 2 minutes back. The journal still reads it as
// «Rezervi ləğv etdi» (end ≤ the change + 60 s), the row stays in «Rezervlər» as run out, «Geri al» brings it back.
// 2) «Qəbula çevir» on a RUN-OUT reserve checked only clashes with other bookings, not breaks — and a run-out reserve is
// not counted when a break is added (brkCheck), so a day off added later silently got a booking inside it. Now refused
// with «Bu vaxt fasilədir»; a standing reserve (the break was added with the warning) still converts.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = "2026-12-17", now = +new Date(t + "T06:00:00Z"), iso = (ms) => new Date(ms).toISOString(), D = 864e5;
  const db = L.seed();
  const id = L.uuid();
  db.appts = [{ id, reader_id: L.R2, date: "2026-12-27", time: "12:00", duration: 60, name: "Rezerv Test", phone: "050 111 22 33", price: 0, share: 0, status: "hold", hold_until: iso(now + 3 * D), note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.OWNER, created_at: iso(now - D), updated_at: iso(now - D) }];
  const id2 = L.uuid(), id3 = L.uuid();
  db.appts.push({ ...db.appts[0], id: id2, name: "Bitmis Rezerv", phone: "050 222 33 44", date: "2026-12-29", time: "10:00", hold_until: iso(now - 3600000) });
  db.appts.push({ ...db.appts[0], id: id3, name: "Bitmis Bos", phone: "050 222 33 55", date: "2026-12-29", time: "15:00", hold_until: iso(now - 3600000) });
  db.breaks = [{ id: L.uuid(), title: "Bayram", start_time: "00:00:00", end_time: "12:00:00", reader_id: L.R2, days: null, date_from: "2026-12-29", date_to: "2026-12-29", skip: null, mday: null }];
  const s = await L.open(L.OWNER, { db, clock: t + "T06:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
    // 2)
    await p.click('#plist .card.hold:has-text("Bitmis Rezerv") [data-act="hold-ok"]'); await p.waitForTimeout(600);
    const tt = await p.evaluate(() => { const e = document.querySelector("#toast"); return e ? e.textContent : ""; });
    check(s.db.appts.find((a) => a.id === id2).status === "hold" && /fasil/.test(tt), "2) a run-out reserve under a break is not turned into a booking: " + tt);
    await p.click('#plist .card.hold:has-text("Bitmis Bos") [data-act="hold-ok"]'); await p.waitForTimeout(600);
    check(s.db.appts.find((a) => a.id === id3).status === "wait", "2) one outside the break converts");
    await p.click('#plist .card.hold:has-text("Rezerv Test") [data-act="view-appt"]'); await p.waitForTimeout(300);
    await p.click('#sheet [data-act="hold-drop"]');
    const pn = await p.evaluate(() => Date.now());
    await p.waitForTimeout(800);
    const hu = +new Date(s.db.appts.find((a) => a.id === id).hold_until);
    check(hu <= pn - 95000, "the release is sent well in the past (a phone ≤ 90 s ahead still ends it on the server): " + ((pn - hu) / 1000) + " s back");
    check(hu > pn - 10 * 60000, "…but not far back (the journal reads it as a release): " + ((pn - hu) / 1000) + " s");
    const txt = await p.evaluate(() => document.body.textContent);
    check(/Rezerv bitib|Vaxtı bitib/.test(txt), "the reserve shows as run out");
    // «Geri al» brings it back to a live end
    await p.click('#undo [data-act="undo"]').catch(() => {});
    await p.waitForTimeout(800);
    const hu2 = +new Date(s.db.appts.find((a) => a.id === id).hold_until);
    check(hu2 > pn + 3600000, "«Geri al» restores a live reserve: " + iso(hu2));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
