// 02.01.2027 (round 10, helper 2): «Kim boşdur» at 14:57, a booking at 15:00: «15:00-dək boşdur + 15:00» — the button opened a form on the busy
// time, refused only after everything was typed. The button now has the first time from which the shortest booking (30 min) fits; none — no button.
const { open, check, seed, uuid, OWNER, R1, R2 } = require("../lib");
module.exports = async () => {
  const day = "2027-01-20", db = seed(), bad = [], ok = (c, m) => { if (!c) bad.push(m); }, now = "2027-01-10T08:00:00Z";
  const ap = (r, t, dur, st) => ({ id: uuid(), reader_id: r, date: day, time: t, duration: dur, name: "P " + t, phone: "050 234 56 78", price: 0, share: 0, status: st || "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: now, updated_at: now });
  const R3 = uuid(), R4 = uuid();
  db.readers.push({ id: R3, name: "Rühan", archived: false, created_at: "2026-11-03T00:00:00Z", color: "#4a7fc9", price: 0, share: 0 }, { id: R4, name: "Aqşin", archived: false, created_at: "2026-11-04T00:00:00Z", color: "#4a7fc9", price: 0, share: 0 });
  // Əli: 15:00–16:00 taken, a break 16:20–17:00; İlkin: busy until 15:00, ten minutes, busy until 16:10; Rühan: free, next at 15:30; Aqşin: busy to the evening's end
  db.appts = [ap(R1, "15:00", 60), ap(R2, "14:00", 60), ap(R2, "15:10", 60), ap(R3, "15:30", 60), ap(R3, "15:00", 30, "cancel"), ap(R4, "14:00", 300), ap(R4, "19:10", 275)];
  db.breaks = [{ id: uuid(), reader_id: R1, title: "Namaz", start_time: "16:20", end_time: "17:00", days: null, date_from: day, date_to: day, skip: null, mday: null, created_at: now }];
  const s = await open(OWNER, { db, clock: "2027-01-20T10:57:00Z" }), p = s.page; p.setDefaultTimeout(10000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.locator('#main [data-act="free"]').first().click(); await p.locator("#sheet .freeb").first().waitFor();
    const r = await p.evaluate(() => { const o = {}; document.querySelectorAll("#sheet .freeb").forEach((b) => { o[b.querySelector("b").textContent] = [b.className.replace(/.*f-/, ""), b.querySelector("small").textContent, b.getAttribute("data-t")]; }); return o; });
    ok(r["Əli"][0] === "free" && /^15:00/.test(r["Əli"][1]) && r["Əli"][2] === "17:00", "Əli free until 15:00, offered 17:00: " + r["Əli"]);
    ok(r["İlkin"][0] === "busy" && /^15:00/.test(r["İlkin"][1]) && r["İlkin"][2] === "16:10", "İlkin: ten minutes between two bookings are not offered: " + r["İlkin"]);
    ok(r["Rühan"][0] === "free" && r["Rühan"][2] === "15:00", "Rühan: exactly 30 minutes fit: " + r["Rühan"]);
    ok(r["Aqşin"][0] === "busy" && r["Aqşin"][2] === null, "Aqşin: nothing fits today, no button: " + r["Aqşin"]);
    await p.waitForTimeout(600); await p.click('#sheet [data-act="free-go"][data-id="' + R1 + '"]'); await p.locator("#f-name").waitFor(); ok(await p.inputValue("#f-time") === "17:00" && await p.inputValue("#f-reader") === R1, "the form opens on the time of the button");
    check(!bad.length, bad.join(" | ")); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
