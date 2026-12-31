// 31.12: 500 or more bookings OLDER than the loaded weeks changed at once (a database update: names tidied, a column filled): such rows
// never come with the whole copy, so «the newest change seen» did not move — every check read the whole copy again, without end, on
// every phone, until somebody changed a booking (99-1229v9-3 covers the bookings of the loaded weeks).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), at = "2027-02-01T08:00:00+00:00", b = db.appts[0]; db.appts.length = 0;
  const mk = (n, m) => { for (let i = 0; i < n; i++) db.appts.push(Object.assign({}, b, { id: L.uuid(), date: m + String(1 + (i % 28)).padStart(2, "0"), time: String(8 + (i % 14)).padStart(2, "0") + ":00", duration: 30, created_at: at, updated_at: at })); };
  mk(700, "2026-11-"); mk(5, "2027-02-"); db.appts.forEach((r) => { r.created_at = r.date + "T04:00:00+00:00"; });
  const s = await L.open(L.OWNER, { db, clock: "2027-02-11T09:00:00Z" });   // no live line: a check each minute
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
    const min = async (n) => { for (let i = 0; i < n; i++) { await p.clock.runFor(60000); await p.waitForTimeout(400); } }, full = () => s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(l) && !/offset=[1-9]/.test(l)).length;
    await min(4);
    db.appts.forEach((r) => { if (r.date < "2027") { r.updated_at = "2027-02-11T09:04:00+00:00"; r.price = 1; } });
    await min(4); s.ctl.log.length = 0; await min(9);
    check(full() === 0, "quiet again: whole copies in 9 minutes: " + full());
    const x = db.appts.find((r) => r.date >= "2027"); x.name = "Yeni Ad"; x.date = "2027-02-11"; x.updated_at = "2027-02-11T09:20:00+00:00"; await min(1);
    check(/Yeni Ad/.test(await p.textContent("body")), "a later change still comes");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
