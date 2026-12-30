// 30.12: a name and a number typed in the evening, no hour yet, the window closed («Yazılanlar saxlanıldı»). In the morning «Geri aç», an hour,
// «Yaz» — the booking was written for yesterday. It goes to the new day, as a form left open over midnight does; a draft
// whose hour was chosen, or whose day was another one, keeps its day.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  const s = await L.open(L.AGENT, { db, clock: "2026-12-31T15:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(8000); const run = (t) => p.clock.runFor(t);
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
    const put = async (name, phone, time, date) => {
      await p.click("#fab"); await run(800); await p.locator("#f-name").waitFor();
      await p.selectOption("#f-reader", L.R1); await p.fill("#f-name", name); await p.fill("#f-phone", phone);
      if (time) await p.fill("#f-time", time); if (date) await p.fill("#f-date", date);
      await p.click('#sheet [data-act="close"]'); await run(800); };
    await put("Saatsız", "050 234 56 78"); await put("Saatlı", "050 234 56 79", "21:00"); await put("Başqa gün", "050 234 56 70", "", "2027-01-05");
    await p.clock.fastForward(14 * 3600000); await run(61000);   // 1 January 2027, 09:01
    const open = async (n) => { await p.click('.draftbox:has-text("' + n + '") [data-act="draft-open"]'); await run(800); await p.locator("#f-date").waitFor(); return p.inputValue("#f-date"); };
    check(/Saatsız, 1 yanvar/.test(await p.textContent('.draftbox:has-text("Saatsız")')), "the notice says the new day");
    let d = await open("Saatlı"); check(d === "2026-12-31", "with its hour it keeps its day: " + d); await p.click('#sheet [data-act="close"]'); await run(800);
    d = await open("Başqa gün"); check(d === "2027-01-05", "another day stays: " + d); await p.click('#sheet [data-act="close"]'); await run(800);
    d = await open("Saatsız"); check(d === "2027-01-01", "without an hour: today: " + d);
    await p.fill("#f-time", "15:00"); await p.click('[data-act="save-appt"]'); await run(1500); await p.waitForTimeout(300);
    const a = db.appts.find((x) => x.name === "Saatsız"); check(a && a.date === "2027-01-01", "written for the new day: " + JSON.stringify(a && [a.date, a.time]));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
