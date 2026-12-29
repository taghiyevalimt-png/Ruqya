// 29.12: a number typed into the statistics on another phone while this one slept came only with the next whole copy (up to 2–3
// hours later): the check on waking read bookings, specialists, staff, breaks, settings — not the typed numbers.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), at = "2026-12-28T08:00:00+00:00"; Object.assign(db.appts[0], { date: "2026-12-28", created_at: at, updated_at: at });
  const ed = (v, k) => ({ id: L.uuid(), kind: "sales", per: "week", period_start: "2026-12-26", agent_id: L.AGENT, col: k, value: v, updated_at: at, updated_by: L.AGENT });
  const old = ed(3, "s"); db.stat_edits.push(old);
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-29T09:00:00Z" });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(5500);
    await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(800);
    const cell = (c) => p.locator('#main [data-act="st-edit"][data-id="' + L.AGENT + '"][data-col="' + c + '"]').first().textContent();
    check(!/7/.test(await cell("w")) && /3/.test(await cell("s")), "before: only the first typed number");
    const hide = (h) => p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    const sleep = async (f) => { await hide(true); await p.clock.fastForward(300000); f(); s.ctl.log.length = 0; await hide(false); await p.waitForTimeout(2500); };
    const full = () => s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts\?select=\*&date=gte/.test(l)).length;
    await sleep(() => { db.stat_edits.push(ed(7, "w")); });
    check(/7/.test(await cell("w")), "the number typed meanwhile is in the table: " + await cell("w")); check(full() === 0, "no whole copy for it");
    await sleep(() => { old.value = 5; });
    check(/5/.test(await cell("s")), "a changed one too: " + await cell("s"));
    await sleep(() => { db.stat_edits.length = 0; });
    check(!/7/.test(await cell("w")), "a removed one goes back to the counted number: " + await cell("w"));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
