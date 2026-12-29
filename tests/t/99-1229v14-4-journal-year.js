// The journal keeps two years. A booking put by mistake on January of the old year and corrected showed «…, 5 yanvar → …, 5 yanvar», a break
// «İlk gün: 1 yanvar → 1 yanvar»; lines of another year had no year. Days of this year stay as they were.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), a = db.appts[0], ln = (id, at, tbl, row, o, n, x) => Object.assign({ id, at, uid: L.OWNER, tbl, op: "UPDATE", row_id: row, old: o, new: n }, x);
  db.breaks = [{ id: L.uuid(), title: "Namaz", start_time: "13:00", end_time: "13:30", reader_id: null, days: null, date_from: "2027-01-01", date_to: null, mday: null, skip: null, created_at: "2027-01-02T08:00:00Z" }];
  db.audit_log = [ln(3, "2027-01-02T09:00:00Z", "appts", a.id, { name: "Test", time: "10:00", date: "2026-01-05", reader_id: L.R1 }, { name: "Test", time: "10:00", date: "2027-01-05", reader_id: L.R1 }, { moved: true }),
    ln(2, "2027-01-02T08:30:00Z", "breaks", db.breaks[0].id, { title: "Namaz", date_from: "2026-01-01" }, { title: "Namaz", date_from: "2027-01-01" }), ln(1, "2026-12-30T08:00:00Z", "appts", a.id, { name: "Test", date: "2027-01-06", note: "" }, { name: "Test", date: "2027-01-06", note: "x" })];
  const s = await L.open(L.OWNER, { db, clock: "2027-01-02T10:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="audit"]'); await p.locator("#au-list .log").nth(2).waitFor(); await p.waitForTimeout(800);
    const t = await p.evaluate(() => [...document.querySelectorAll("#au-list .log")].map((x) => x.innerText.replace(/\s+/g, " "))), h = await p.evaluate(() => [...document.querySelectorAll("#au-list .audday")].map((x) => x.textContent));
    check(/5 yanvar 2026 → [^0-9]*5 yanvar(?! 20)/.test(t[0]), "a booking: " + t[0]); check(/1 yanvar 2026 → 1 yanvar(?! 20)/.test(t[1]), "a break: " + t[1]);
    check(/30 dekabr 2026/.test(h[1]) && /30 dekabr 2026, 12:00/.test(t[2]), "a line of the old year: " + h[1] + " / " + t[2]); check(!/20\d\d/.test(h[0]), "this year without its year: " + h[0]);
    await p.click('[data-act="audit-mode"][data-id="moves"]'); await p.locator("#au-list .log.move").first().waitFor(); check(/5 yanvar 2026 → /.test((await p.locator("#au-list .log.move").first().innerText()).replace(/\s+/g, " ")), "«Tarix və ad dəyişiklikləri»");
    check(!s.errors.length, s.errors.join("; "));
  } finally { await s.close(); }
};
