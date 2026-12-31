// 31.12: a new break «every week» / «every day» with no last day, its first day typed as day and month on a computer (the year stays 2026):
// it was saved from last January without a word — «every week» on Friday (02.01.2026) instead of Saturday (02.01.2027).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = []; db.breaks = [];
  const s = await L.open(L.OWNER, { db, clock: "2026-12-31T06:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(6000); const run = (t) => p.clock.runFor(t); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
    const form = async (rep) => { await p.click("#fab"); await run(800); await p.click('#sheet [data-act="kind"][data-id="brk"]'); await run(800); await p.fill("#b-title", rep); await p.fill("#b-date", "2026-01-02"); await p.dispatchEvent("#b-date", "change"); await p.selectOption("#b-rep", rep); await run(200); };
    const save = async () => { await run(700); await p.click('#sheet [data-act="save-break"]'); await run(900); await p.waitForTimeout(250); };
    await form("week"); await save(); check(!db.breaks.length && /2026/.test(await p.textContent("#b-err")), "asked first: " + JSON.stringify(db.breaks));
    await p.fill("#b-date", "2027-01-02"); await p.dispatchEvent("#b-date", "change"); await run(200); await save();
    check(db.breaks.length === 1 && db.breaks[0].date_from === "2027-01-02" && String(db.breaks[0].days) === "6", "Saturdays from 2 January 2027: " + JSON.stringify(db.breaks));
    await form("day"); await save(); check(db.breaks.length === 1, "every day: asked too"); await save(); check(db.breaks.length === 2, "a second tap saves it");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
