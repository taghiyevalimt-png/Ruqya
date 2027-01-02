// 02.01.2027 (round 9, helper 10): a finger that taps twice (people not used to phones do it on every button).
//  1) Fasilə: «Bu vaxta artıq N qəbul yazılıb» and «Tarixi yoxlayın» were passed by the second tap of the same touch: the break was saved, the words unseen;
//  2) Qeydiyyat: the same with an unknown code; a good number was written, and red «Mobil nömrəni yazın.» stood under the field as if it was not;
//  3) a break's card: «Dəyiş» pressed «Yadda saxla» of the form that opened under the finger (it closed again), «Sil» pressed «İmtina».
// A second tap a moment later still saves.
const { open, check, seed, uuid, OWNER, R1 } = require("../lib");
module.exports = async () => {
  const clock = "2027-01-20T06:00:00Z", day = "2027-01-20", db = seed(), z = db.appts[0];
  db.appts = [{ ...z, id: uuid(), reader_id: R1, date: "2027-01-21", time: "15:00", duration: 60, created_at: "2027-01-19T06:00:00Z", updated_at: "2027-01-19T06:00:00Z" }];
  const b0 = { reader_id: R1, skip: null, mday: null, created_at: "2026-12-01T00:00:00Z" };
  db.breaks = [{ ...b0, id: uuid(), title: "Birdəfəlik", start_time: "11:00", end_time: "12:00", days: null, date_from: day, date_to: day }, { ...b0, id: uuid(), title: "Həftəlik", start_time: "13:00", end_time: "14:00", days: [3], date_from: "2026-12-02", date_to: null }];
  db.registrations = [];
  const s = await open(OWNER, { db, clock }), p = s.page, bad = [], ok = (c, m) => { if (!c) bad.push(m); }; p.setDefaultTimeout(10000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    const tap2 = async (q) => { const e = p.locator(q).first(); await e.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); const b = await e.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      // both touches by the browser's own clock: a slow computer must not turn a double tap into two taps
      await p.evaluate(([x, y]) => { const t = document.elementFromPoint(x, y); t.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window }));
        return new Promise((done) => { const c = new MessageChannel(); let n = 0; c.port1.onmessage = () => { if (++n < 5) { c.port2.postMessage(0); return; } const u = document.elementFromPoint(x, y); if (u) u.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window })); done(); }; c.port2.postMessage(0); }); }, [x, y]);
      await p.waitForTimeout(600); };
    const hid = () => p.locator("#overlay").isHidden(), err = (id) => p.evaluate((i) => { const e = document.getElementById(i); return e && !e.hidden ? e.textContent : ""; }, id);
    const shut = async () => { if (!await hid()) { await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500); } };
    // 1) a new break over a booking, and one in the past
    for (const [d, words] of [["2027-01-21", /1 qəbul yazılıb/], ["2026-11-03", /Tarixi yoxlayın/]]) {
      const n = db.breaks.length; await p.click("#fab"); await p.click('#sheet [data-act="kind"][data-id="brk"]'); await p.waitForTimeout(700);
      await p.fill("#b-date", d); await p.fill("#b-start", "14:00"); await p.fill("#b-end", "18:00"); await tap2('#sheet [data-act="save-break"]');
      ok(db.breaks.length === n, d + ": the double tap saved the break past the warning"); ok(!await hid() && words.test(await err("b-err")), d + ": the warning stands: " + await err("b-err"));
      if (!await hid()) { await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(600); ok(db.breaks.length === n + 1 && await hid(), d + ": a later tap saves it: " + (db.breaks.length - n)); } await shut(); }
    // 3) the card of a break
    const card = async (t) => { await p.locator('#cal [data-act="brk-one"]', { hasText: t }).first().click(); await p.locator('#sheet [data-act="brk-edit"]').waitFor(); await p.waitForTimeout(700); };
    await card("Birdəfəlik"); await tap2('#sheet [data-act="brk-edit"]'); ok(!await hid() && await p.locator("#b-title").count() === 1, "«Dəyiş» tapped twice: the form is open"); await shut();
    await card("Həftəlik"); await tap2('#sheet [data-act="brk-del"]'); ok(await p.locator('#sheet [data-act="brk-scope"]').count() > 0, "«Sil» tapped twice: the question is there"); await shut();
    ok(db.breaks.some((x) => x.title === "Həftəlik" && !x.skip), "nothing deleted");
    // 2) Qeydiyyat
    await p.click('#tabs [data-tab="reg"]'); await p.fill("#reg-phone", "013 234 56 78"); await tap2('[data-act="reg-add"]');
    ok(db.registrations.length === 0 && /013/.test(await err("reg-err")), "an unknown code is asked about: " + db.registrations.length + " " + await err("reg-err"));
    if (!db.registrations.length) { await p.click('[data-act="reg-add"]'); await p.waitForTimeout(500); ok(db.registrations.length === 1, "a later tap writes it"); }
    const n1 = db.registrations.length; await p.waitForTimeout(500); await p.fill("#reg-phone", "050 234 56 78"); await tap2('[data-act="reg-add"]');
    ok(db.registrations.length === n1 + 1 && await err("reg-err") === "", "written once, no red words: " + (db.registrations.length - n1) + " «" + await err("reg-err") + "»");
    check(!bad.length, bad.join(" | ")); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
