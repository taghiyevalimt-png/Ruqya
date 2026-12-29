// 29.12 (time and dates): a day put right from January 2026 to January 2027 (the year left in the date field) read «Tarix: … 3 yanvar →
// … 3 yanvar» in the journal, a break too. A day of another year has its year; a day of this year has none, as before.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0], bid = L.uuid();
  Object.assign(a, { date: "2027-01-03" });
  const row = (id, tbl, rid, old, nw) => ({ id, at: "2026-12-29T07:0" + id + ":00Z", uid: L.OWNER, tbl, op: "UPDATE", row_id: rid, old, new: nw });
  db.audit_log = [
    row(1, "appts", a.id, { id: a.id, name: "Aysel", date: "2026-01-03", time: "14:00" }, { id: a.id, name: "Aysel", date: "2027-01-03", time: "14:00" }),
    row(2, "breaks", bid, { id: bid, title: "Bayram", start_time: "00:00", end_time: "23:59", date_from: "2026-01-02" }, { id: bid, title: "Bayram", start_time: "00:00", end_time: "23:59", date_from: "2027-01-02" }),
    row(3, "appts", a.id, { id: a.id, name: "Leyla", date: "2026-12-30", time: "15:00" }, { id: a.id, name: "Leyla", date: "2026-12-31", time: "15:00" })];
  const s = await L.open(L.OWNER, { db, clock: "2026-12-29T08:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000); const run = (t) => p.clock.runFor(t);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
    await p.click('#tabs [data-tab="readers"]'); await run(500); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await run(500);
    await p.click('#main [data-act="audit"]'); await run(500); await p.locator("#sheet .log").first().waitFor(); await run(500);
    const j = await p.evaluate(() => [...document.querySelectorAll("#sheet .log")].map((x) => x.textContent.replace(/\s+/g, " ")));
    const f = (n) => j.find((x) => x.includes(n)) || "";
    check(/3 yanvar → .*3 yanvar 2027/.test(f("Aysel")), "the booking's day with its year: " + f("Aysel"));
    check(/2 yanvar → 2 yanvar 2027/.test(f("Bayram")), "the break's day with its year: " + f("Bayram"));
    check(/30 dekabr → .*31 dekabr/.test(f("Leyla")), "this year without the year: " + f("Leyla"));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
