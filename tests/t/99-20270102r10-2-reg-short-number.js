// 02.01.2027 (round 9, helper 10): «Qeydiyyat», a number typed in a hurry or pasted from the contacts.
//  1) one digit missing («050 234 56 7»): the app put a «0» in front, asked about «the code 005» nobody had typed, and the second tap wrote 005 023 45 67;
//  2) the field held 20 signs: «+994 (050) 234-56-78» with the contacts' invisible signs around lost its last digit — the same question, the same wrong number.
const { open, check, seed, AGENT } = require("../lib");
module.exports = async () => {
  const db = seed(), bad = [], ok = (c, m) => { if (!c) bad.push(m); }; db.registrations = [];
  const s = await open(AGENT, { db }), p = s.page; p.setDefaultTimeout(10000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.click('#tabs [data-tab="reg"]'); await p.locator("#reg-phone").waitFor();
    const add = async (v) => { await p.focus("#reg-phone"); await p.evaluate(() => document.activeElement.select()); await p.keyboard.insertText(v); const n = db.registrations.length;
      await p.click('[data-act="reg-add"]'); await p.waitForTimeout(700); const e = await p.evaluate(() => { const x = document.getElementById("reg-err"); return x.hidden ? "" : x.textContent; });
      if (e && db.registrations.length === n) { await p.click('[data-act="reg-add"]'); await p.waitForTimeout(500); } return { e, got: db.registrations.slice(n).map((x) => x.phone).join() }; };
    for (const v of ["050 234 56 7", "+994 050 234 56 7", "0050234567"]) { const r = await add(v); ok(!r.got && /Nömrə düzgün deyil/.test(r.e), v + ": not written, said plainly: «" + r.e + "» " + r.got); }
    for (const [v, w] of [["\u202a\u200e+994 (050) 234-56-78\u202c", "050 234 56 78"], ["50 234 56 79", "050 234 56 79"], ["994502345670", "050 234 56 70"]]) { const r = await add(v); ok(r.got === w && !r.e, v + ": " + r.got + " " + r.e); }
    const r = await add("011 234 56 78"); ok(/011/.test(r.e) && r.got === "011 234 56 78", "a new code is still asked about once: " + JSON.stringify(r));
    check(!bad.length, bad.join(" | ")); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
