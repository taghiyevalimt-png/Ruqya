// 09.12 22:41 (owner: «ещё раз ищи ошибки… стабильность, плавность, скорость»), check after the return to 06.12:
// - «Bir sətirlə yaz»: «Ramil +994 50 210 29 26 10.12 9:30» took the «10» of the date into the number (and the date
//   was lost); the date is read before the number now;
// - what the line had put into a field and is no longer in it went on standing there (a wrong number typed, then
//   corrected, or another specialist named and taken out); now it goes back — a field changed by hand is left alone;
// - the row of patients' sections had the class of a patient's row («prow»), which is drawn only when near the screen
//   (content-visibility) — the row of buttons was clipped and measured as 64 px before it showed; its own class now.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), tom = (() => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();
  const db = L.seed(); db.appts = [];
  const s = await L.open(L.OWNER, { db, clock: t + "T05:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    const v = () => p.evaluate(() => ["f-name", "f-phone", "f-date", "f-time", "f-reader"].map((id) => document.getElementById(id).value));
    const y = t.slice(0, 4), dd = t.slice(8, 10), mm = t.slice(5, 7);
    await p.fill("#f-line", "Ramil +994 50 210 29 26 " + +dd + "." + mm + " 9:30"); await p.waitForTimeout(200);
    let r = await v();
    check(r[1] === "+994 50 210 29 26" && r[2] === t && r[3] === "09:30", "the date before the number: " + JSON.stringify(r));
    await p.fill("#f-line", "Aysel 050 111 22 33 sabah 14:00 Əli"); await p.waitForTimeout(200);
    r = await v(); check(r[2] === tom && r[4] === L.R1, "named: tomorrow, Əli: " + JSON.stringify(r));
    await p.fill("#f-line", "Aysel 14:00"); await p.waitForTimeout(200);
    r = await v(); check(r[1] === "" && r[2] === t && r[4] === "", "taken out of the line: the number, the day and the specialist go back: " + JSON.stringify(r));
    await p.fill("#f-phone", "055 999 88 77"); await p.fill("#f-line", "Aysel 050 111 22 33 14:00"); await p.waitForTimeout(100); await p.fill("#f-line", "Aysel 14:00"); await p.waitForTimeout(200);
    r = await v(); check(r[1] === "", "a number the line put in goes back when taken out: " + JSON.stringify(r));
    await p.fill("#f-phone", "055 999 88 77"); await p.fill("#f-line", "Aysel 14:00 "); await p.waitForTimeout(200);
    r = await v(); check(r[1] === "055 999 88 77", "a number typed by hand stays: " + JSON.stringify(r));
    await p.click('[data-act="close"]'); await p.click('[data-act="draft-drop"]').catch(() => {}); await p.waitForTimeout(300);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(600);
    const row = await p.evaluate(() => { const e = document.querySelector("#main .psrow"); return e ? { cv: getComputedStyle(e).contentVisibility || "visible", prow: e.classList.contains("prow"), rows: document.querySelectorAll("#plist .reader.prow").length } : null; });
    check(row && row.cv !== "auto" && !row.prow, "the sections' row is drawn as a row of buttons, not as a patient's row: " + JSON.stringify(row));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
