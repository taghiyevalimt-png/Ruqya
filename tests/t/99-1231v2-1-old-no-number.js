// 31.12: old bookings and reserves with no number at all (written before the number rule). «0000» could be moved and corrected, an empty
// number could not: «Dəyiş» → another day or a note → «Nömrə olmadan qəbul yadda saxlanmır». A new booking still needs its number.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), z = db.appts[0], mk = (o) => Object.assign({}, z, { id: L.uuid(), created_by: L.AGENT, created_at: "2026-12-20T08:00:00Z", updated_at: "2026-12-20T08:00:00Z", duration: 60, date: "2027-01-02" }, o);
  db.appts = [mk({ name: "Boş", phone: "", time: "09:00" }), mk({ name: "Sıfır", phone: "0000", time: "11:00" }), mk({ name: "Rezerv", phone: "", time: "15:00", date: "2027-01-05", status: "hold", hold_until: "2027-01-02T10:00:00Z" })];
  const s = await L.open(L.AGENT, { db, clock: "2026-12-31T06:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(6000); const run = (t) => p.clock.runFor(t);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
    const row = (id) => db.appts.find((x) => x.id === id);
    const edit = async (id, f) => {
      await p.evaluate((d) => window.ruqyaOpen(d, false), row(id).date); await run(900);
      await p.locator('#cal [data-id="' + id + '"]').first().click(); await run(800); await p.click('#sheet [data-act="edit-appt"]'); await run(800);
      for (const k in f) await p.fill(k, f[k]); await p.click('#sheet [data-act="save-appt"]'); await run(1200); await p.waitForTimeout(250); };
    for (const a of db.appts.slice()) {
      const to = a.status === "hold" ? "2027-01-06" : "2027-01-03", ph = a.phone;
      await edit(a.id, { "#f-date": to, "#f-note": "köçürüldü" });
      check(row(a.id).date === to && row(a.id).note === "köçürüldü" && row(a.id).phone === ph, a.name + " is moved: " + JSON.stringify([row(a.id).date, row(a.id).note, await p.locator("#f-err").textContent().catch(() => "")]));
      await edit(a.id, { "#f-phone": "050 234 5" }); check(row(a.id).phone === ph && await p.locator("#f-err:not([hidden])").count() === 1, a.name + ": half a number is refused");
      await p.fill("#f-phone", "050 234 56 7" + a.time[1]); await p.click('#sheet [data-act="save-appt"]'); await run(1200); await p.waitForTimeout(250);
      check(/^050 234/.test(row(a.id).phone), a.name + ": the number is written in: " + row(a.id).phone); }
    await edit(db.appts[1].id, { "#f-phone": "" }); check(/^050 234/.test(row(db.appts[1].id).phone) && await p.locator("#f-err:not([hidden])").count() === 1, "a real number cannot be wiped");
    await p.click('#sheet [data-act="close"]'); await run(900);
    await p.click("#fab"); await run(800); await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", "Yeni"); await p.fill("#f-time", "20:00"); await p.click('#sheet [data-act="save-appt"]'); await run(900);
    check(db.appts.length === 3 && await p.locator("#f-err:not([hidden])").count() === 1, "a new booking needs a number");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
