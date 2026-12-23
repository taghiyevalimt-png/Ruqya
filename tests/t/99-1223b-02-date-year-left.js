// 23.12 (time ahead): the date field on a computer in late December. The clerk types only the day and the month («01.01») and
// the year stays 2026: the booking was saved for 1 January 2026 without a word — not in «Təsdiq», and the time on 1 January 2027
// stayed free. The same for days off («İstirahət günləri» 2–5 January): they closed nothing. Now a day more than 30 days back
// (or 11 months ahead: «28.12» typed in January) is asked about once; the right year, a session written a few days late and an
// edit that does not touch the day are saved at once, as before.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed();
  db.appts.push(Object.assign({}, db.appts[0], { id: L.uuid(), name: "Köhnə", phone: "0501119988", date: "2026-11-10", time: "11:00", created_by: L.OWNER }));
  const s = await L.open(L.OWNER, { db, clock: "2026-12-29T08:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000);
    const run = (t) => p.clock.runFor(t);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(1500);
    const form = async (name, phone, time) => { await p.click('#tabs [data-tab="day"]'); await run(400); await p.click("#fab"); await run(800); await p.locator("#f-date").waitFor();
      await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", name); await p.fill("#f-phone", phone); await p.fill("#f-time", time); };
    const save = async () => { await p.click('#sheet [data-act="save-appt"]'); await run(900); await p.waitForTimeout(250); };
    const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    const row = (n) => db.appts.find((a) => a.name === n);

    await form("Yanvar", "0501112233", "14:00");
    await p.focus("#f-date"); await p.keyboard.type("0101");   // as at a computer: day and month over «29.12.2026»
    const typed = await p.inputValue("#f-date");
    check(typed === "2026-01-01", "the browser keeps the year: " + typed);
    await save();
    check(!row("Yanvar"), "a booking for " + (row("Yanvar") || {}).date + " was saved without a question");
    check(/1 yanvar 2026/.test(await err()), "the day with its year is named: " + await err());
    await p.fill("#f-date", "2027-01-01"); await save();
    check(row("Yanvar") && row("Yanvar").date === "2027-01-01", "the corrected day is saved at the first tap");

    await form("Gec", "0501112244", "15:00"); await p.fill("#f-date", "2026-12-26"); await save();
    check(row("Gec") && row("Gec").date === "2026-12-26", "a session written three days late: no question");

    await form("Israr", "0501112255", "16:00"); await p.fill("#f-date", "2026-01-05"); await save(); check(!row("Israr"), "asked first"); await run(700); await save();
    check(row("Israr") && row("Israr").date === "2026-01-05", "a second tap saves it");

    // days off: 2–5 January with the year left
    await p.click('#tabs [data-tab="readers"]'); await run(500); await p.click('[data-act="set-sec"][data-id="breaks"]'); await run(500);
    await p.click('[data-act="new-off"]'); await run(800);
    await p.fill("#b-date", "2026-01-02"); await p.fill("#b-until", "2026-01-05");
    const sv = async () => { await p.click('#sheet [data-act="save-break"]'); await run(900); await p.waitForTimeout(250); };
    await sv(); check(!db.breaks.length, "days off " + JSON.stringify(db.breaks.map((b) => b.date_from + "–" + b.date_to)) + " were saved without a question");
    await p.fill("#b-date", "2027-01-02"); await p.fill("#b-until", "2027-01-05"); await sv();
    check(db.breaks.length === 1 && db.breaks[0].date_from === "2027-01-02" && db.breaks[0].date_to === "2027-01-05", "the corrected days off are saved: " + JSON.stringify(db.breaks));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
