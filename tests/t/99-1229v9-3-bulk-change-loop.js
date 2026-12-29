// 29.12: 500 or more bookings changed at once (a database update touches every row): the check «what changed» read the whole copy,
// but did not note that these changes were seen — each next check read the whole copy again (every minute or every three, each
// phone) until somebody changed a booking.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), at = "2026-12-28T08:00:00+00:00", b = db.appts[0]; db.appts.length = 0;
  for (let i = 0; i < 600; i++) db.appts.push(Object.assign({}, b, { id: L.uuid(), date: "2026-12-" + String(1 + (i % 28)).padStart(2, "0"), time: String(8 + (i % 14)).padStart(2, "0") + ":00", duration: 30, created_at: at, updated_at: at }));
  const s = await L.open(L.OWNER, { db, clock: "2026-12-29T09:00:00Z" });   // no live line: a check each minute
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
    const min = async (n) => { for (let i = 0; i < n; i++) { await p.clock.runFor(60000); await p.waitForTimeout(500); } }, full = () => s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(l) && !/offset=[1-9]/.test(l)).length;
    await min(4);
    db.appts.forEach((r) => { r.updated_at = "2026-12-29T09:04:00+00:00"; r.price = 1; });
    s.ctl.log.length = 0; await min(4); check(full() >= 1, "the change is noticed");
    s.ctl.log.length = 0; await min(9); check(full() === 0, "then quiet: whole copies in 9 minutes: " + full());
    db.appts[0].name = "Yeni Ad"; db.appts[0].date = "2026-12-29"; db.appts[0].updated_at = "2026-12-29T09:20:00+00:00"; await min(1);
    check(/Yeni Ad/.test(await p.textContent("body")), "a later change still comes");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
