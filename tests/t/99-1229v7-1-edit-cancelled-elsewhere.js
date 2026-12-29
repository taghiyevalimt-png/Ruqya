// The form of a booking is open; meanwhile a colleague cancels it. «Yadda saxla» moved the cancelled booking to the new time
// without a word: the patient was promised a time that nobody keeps. Now said, with who cancelled; a second tap saves anyway.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { rt: true, db: L.seed(), clock: L.bakuToday(0) + "T08:30:00+04:00" });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const a = s.db.appts[0]; a.date = L.bakuToday(0); a.time = "18:00"; a.status = "wait"; a.updated_at = new Date(Date.now()).toISOString(); s.ctl.rt("UPDATE", "appts", { ...a }, { id: a.id }); await p.waitForTimeout(600);
    await p.click('#cal .ev[data-id="' + a.id + '"]'); await p.waitForTimeout(400); await p.click('[data-act="edit-appt"]'); await p.locator("#f-time").waitFor();
    Object.assign(a, { status: "cancel", cancelled_by: L.AGENT, cancelled_at: new Date().toISOString(), updated_at: new Date(Date.now() + 1000).toISOString() }); s.ctl.rt("UPDATE", "appts", { ...a }, { id: a.id }); await p.waitForTimeout(500);
    await p.evaluate(() => { const e = document.getElementById("f-time"); if (e.tagName === "SELECT" && !e.querySelector('option[value="20:00"]')) e.add(new Option("20:00", "20:00")); e.value = "20:00"; });
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    const err = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    check(a.time.slice(0, 5) === "18:00" && /indicə başqası dəyişdi/.test(err) && /Ləğv etdi/.test(err), "said that it was cancelled meanwhile: " + a.time + " «" + err + "»");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    check(a.time.slice(0, 5) === "20:00" && a.status === "cancel", "a second tap saves: " + a.time + " " + a.status);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
