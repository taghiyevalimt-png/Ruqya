// 31.12: the whole copy is read 1000 bookings a page. Bookings deleted (or moved) while it was being read shifted the next page: a booking that
// still stands was in neither page — gone from the calendar, its time shown as free, until the next check up to 3 minutes later.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), at = "2027-02-01T08:00:00+00:00", b = db.appts[0]; db.appts.length = 0;
  const day = (i) => new Date(Date.UTC(2027, 1, 28) - i * 864e5).toISOString().slice(0, 10);
  for (let i = 0; i < 1500; i++) db.appts.push(Object.assign({}, b, { id: L.uuid(), date: day(Math.floor(i / 28)), time: String(8 + ((i % 28) >> 1)).padStart(2, "0") + ":" + (i % 2 ? "30" : "00"), duration: 30, name: "Pasiyent " + i, created_at: at, updated_at: at }));
  const sorted = db.appts.slice().sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : x.id < y.id ? -1 : 1));
  const keep = sorted[1000], gone = sorted.slice(10, 13);   // the first booking of the second page; three of the first page are deleted
  let n = 0, s;
  s = await L.open(null, { db, rt: true, clock: "2027-02-11T09:00:00Z" });
  try {
    const p = s.page; let arm = false;
    await s.context.route(/\/rest\/v1\/appts\?select=\*&date=gte.*offset=1000/, async (r) => { if (arm && !n++) { db.appts = db.appts.filter((a) => gone.indexOf(a) < 0); gone.forEach((g) => s.ctl.rt("DELETE", "appts", null, { id: g.id })); await new Promise((x) => setTimeout(x, 300)); } return r.fallback(); });
    s.ctl.uid = L.OWNER; await p.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [L.tokenKey, JSON.stringify(L.session(L.OWNER))]);
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(6000);
    arm = true; s.ctl.rt("UPDATE", "staff", db.staff[1], db.staff[1]); await p.waitForTimeout(9000);
    check(n >= 1, "the copy was read again while bookings were deleted");
    await L.goDay(p, keep.date); await p.waitForTimeout(500);
    const t = await p.textContent("#main");
    check(t.indexOf(keep.name) >= 0, "a standing booking (" + keep.name + ", " + keep.date + " " + keep.time + ") is missing from the calendar");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
