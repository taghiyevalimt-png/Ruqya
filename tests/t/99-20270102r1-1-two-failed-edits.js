// 02.01.2027: a booking's note did not reach the server («Yazdıqlarınız itməyib: Geri aç»), then its hour was changed and that did not reach it either: the second
// draft replaced the first one, the note was gone without a word. And the same change typed again leaves one draft; a change the server has after all leaves none.
const L = require("../lib"); let bad = []; const check = (c, m) => { if (!c) bad.push(m); };
module.exports = async () => {
  bad = []; const day = "2027-01-22", db = L.seed(), a = db.appts[0]; Object.assign(a, { date: day, name: "Aysel", phone: "050 234 56 78", created_by: L.AGENT });
  const s = await L.open(L.AGENT, { db, clock: "2027-01-20T06:00:00Z" });
  try {
    const p = s.page, W = (n) => p.waitForTimeout(n); p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await W(1200); await L.goDay(p, day); await W(400);
    const box = () => p.evaluate(() => [...document.querySelectorAll(".draftbox p")].map((x) => x.textContent)), until = async (n) => { for (let i = 0; i < 50 && (await box()).length !== n; i++) await W(100); await W(300); return (await box()).length; };
    const ed = async (v, fail) => { await p.click('#main [data-act="view-appt"][data-id="' + a.id + '"]'); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-note").waitFor(); await W(500);
      for (const f in v) await p.fill(f, v[f]); if (fail) s.ctl.failWrite = "net"; await p.click('#sheet [data-act="save-appt"]'); for (let i = 0; i < 50 && s.ctl.failWrite; i++) await W(100); await W(600); };
    await ed({ "#f-note": "əri ilə gələcək" }, 1); check(await until(1) === 1, "the note not saved is offered");
    await ed({ "#f-time": "12:00" }, 1); check(await until(2) === 2, "the hour too, and the note still: " + JSON.stringify(await box()));
    await ed({ "#f-time": "13:00" }, 1); check(await until(2) === 2, "the hour typed again replaces only the former hour: " + JSON.stringify(await box()));
    for (let k = 0; k < 2; k++) { const n = await p.locator('[data-act="draft-open"]').count(); if (!n) break; await p.locator('[data-act="draft-open"]').first().click(); await p.locator("#f-note").waitFor(); await W(500); await p.click('#sheet [data-act="save-appt"]'); await until(n - 1); await W(900); }
    check(a.note === "əri ilə gələcək" && a.time === "13:00", "both reach the server: " + a.time + " / " + a.note); check(await until(0) === 0, "nothing unsaved is left: " + JSON.stringify(await box()));
    // the note reached the server although its answer was lost, the hour was moved since: nothing is unsaved after the next load
    await ed({ "#f-note": "ikinci qeyd" }, 1); await until(1); Object.assign(a, { note: "ikinci qeyd", time: "15:00", updated_at: "2027-01-20T06:10:00+00:00" });
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await W(2500); await L.goDay(p, day); check(await until(0) === 0, "a note the server has is not «unsaved»: " + JSON.stringify(await box()));
    L.check(!bad.length, bad.join(" || ")); L.check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
