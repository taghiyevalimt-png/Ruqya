// 31.12: the second touch of a double tap falls on what the first one brought under the finger. «Yadda saxla» → a new empty form («+ Yaz»
// stands there); «Qəbula çevir» → «Təsdiq aldı» ticked, though nobody confirmed; the last tap of «Ləğv et» → its own «Geri al»: the
// booking was not cancelled; «Ödəniş edib» on and off. A tap elsewhere right after, or here a moment later, still counts.
const L = require("../lib"); let bad = []; const check = (c, m) => { if (!c) bad.push(m); };   // all of them are told at once
module.exports = async () => {
  bad = [];
  const day = L.bakuToday(3), db = L.seed(), z = db.appts[0], mk = (o) => Object.assign({}, z, { id: L.uuid(), created_by: L.AGENT, date: day, duration: 60, confirmed: false, settled: false }, o);
  db.appts = [mk({ name: "Rezerv", time: "10:00", place: "onlayn", phone: "050 234 56 71", status: "hold", hold_until: new Date(Date.now() + 864e5).toISOString() }), mk({ name: "Adi", time: "12:00", phone: "050 234 56 72" }), mk({ name: "Onlayn", place: "onlayn", time: "14:00", phone: "050 234 56 73" })];
  const [H, A, O] = db.appts.map((a) => a.id), row = (id) => db.appts.find((x) => x.id === id);
  const s = await L.open(L.AGENT, { db, touch: true });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const tap2 = async (sel, fx, gap) => { const b = p.locator(sel).first(); await b.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); const q = await b.boundingBox(), x = q.x + q.width * fx, y = q.y + q.height / 2;
      await p.touchscreen.tap(x, y); await p.waitForTimeout(gap); await p.touchscreen.tap(x, y); await p.waitForTimeout(1300); };
    const view = async (id) => { await p.evaluate((d) => window.ruqyaOpen(d, false), day); await p.waitForTimeout(900); await p.locator('#cal [data-id="' + id + '"]').first().click(); await p.waitForTimeout(900); };
    const shut = () => p.locator("#overlay").isHidden();
    await view(O); await tap2('#sheet [data-act="paid"]', 0.5, 180); check(row(O).settled === true, "«Ödəniş edib» stays on");
    if (row(O).settled) await p.click('#sheet [data-act="paid"]'); await p.waitForTimeout(500); check(row(O).settled === false, "a later tap takes it off");
    await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(900); await p.fill("#f-note", "qeyd"); await tap2('#sheet [data-act="save-appt"]', 0.5, 130);
    check(row(O).note === "qeyd" && await shut(), "saved, and no new form opened: " + row(O).note);
    if (!await shut()) { await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(700); }
    await view(H); await tap2('#sheet [data-act="hold-ok"]', 0.5, 200); check(row(H).status === "wait" && !row(H).confirmed, "a reserve turned into a booking is not «confirmed»: " + row(H).confirmed);
    if (!row(H).confirmed) await p.click('#sheet [data-act="conf"]'); await p.waitForTimeout(500); check(row(H).confirmed === true, "«Təsdiq aldı» pressed itself works"); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(700);
    await view(A); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(800); await tap2('#sheet [data-act="cancel-appt"]', 0.75, 200);
    check(row(A).status === "cancel", "«Ləğv et» stands: " + row(A).status);
    if (row(A).status === "cancel") await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(700); check(row(A).status === "wait", "«Geri al» a moment later works: " + row(A).status);
    // the second touch of «Geri al» fell on the specialist under it: only his column was left in the calendar
    await p.locator("#undo.on").waitFor({ state: "detached", timeout: 100 }).catch(() => {}); await view(A); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(800); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(700); await tap2('#undo [data-act="undo"]', 0.5, 280);
    check(await p.evaluate(() => !JSON.parse(localStorage.getItem("ruqya.sel") || "[]").length), "«Geri al» chose no specialist");
    // the phone's clock set back an hour right after a save: the same place still answers (by the touch's own time, not the clock)
    await p.locator("#undo.on").waitFor({ state: "detached", timeout: 7000 }).catch(() => {}); await view(O); await p.click('#sheet [data-act="edit-appt"]'); await p.waitForTimeout(900);
    const sb = await p.locator('#sheet [data-act="save-appt"]').boundingBox(), fb = await p.locator("#fab").boundingBox(), ix = Math.max(sb.x, fb.x) + 8, iy = Math.max(sb.y, fb.y) + 8;
    if (ix < Math.min(sb.x + sb.width, fb.x + fb.width) && iy < Math.min(sb.y + sb.height, fb.y + fb.height)) {
      await p.touchscreen.tap(ix, iy); await p.evaluate(() => { const f = Date.now; Date.now = () => f() - 36e5; }); await p.waitForTimeout(1100); check(await shut(), "saved");
      await p.touchscreen.tap(ix, iy); await p.waitForTimeout(900); check(!await shut(), "the clock set back: «+» at the same place still opens the form");
    } else check(false, "set-up: «Yadda saxla» and «+» are not at one place");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
    L.check(!bad.length, bad.join(" || "));
  } finally { await s.close(); }
};
