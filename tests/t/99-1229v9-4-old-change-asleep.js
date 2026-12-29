// 29.12: a booking older than the loaded weeks changed on another phone while this one slept (two names of a patient merged, a
// patient's data deleted at his request): the list of patients went on showing the old name and number until the next day.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), at = "2026-09-10T08:00:00+00:00"; Object.assign(db.appts[0], { date: "2026-12-28", created_at: "2026-12-28T08:00:00+00:00", updated_at: "2026-12-28T08:00:00+00:00" });
  const O = Object.assign({}, db.appts[0], { id: L.uuid(), date: "2026-09-10", name: "Köhnə Pasiyent", phone: "050 234 56 78", created_at: at, updated_at: at }); db.appts.push(O);
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-29T09:00:00Z" });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(5500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
    const main = () => p.textContent("#main"); check(/Köhnə Pasiyent/.test(await main()), "the old patient is in the list");
    const hide = (h) => p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    await hide(true); await p.clock.fastForward(300000);
    O.name = "Silinmiş"; O.phone = ""; O.note = ""; O.updated_at = "2026-12-29T09:03:00+00:00"; await hide(false); await p.waitForTimeout(3500);
    check(!/Köhnə Pasiyent/.test(await main()), "the deleted name is no longer shown");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
