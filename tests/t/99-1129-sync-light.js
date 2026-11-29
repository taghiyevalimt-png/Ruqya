// 29.11 (owner: «ищи ошибки … в том числе которые могут возникнуть в будущем»): every return to the app read all
// registrations of 75 days again — later that is thousands of rows each time. Now only the new rows plus a row count
// (a deletion made elsewhere reads the period again). (The chat part was removed with «Mesajlar», 29.11.)
const { open, check, OWNER, AGENT, seed } = require("../lib");
const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
const hide = (p, on) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, on);
module.exports = async () => {
  const db = seed();
  db.registrations = [{ id: "d0000000-0000-4000-8000-000000000001", phone: "050 111 22 33", created_by: AGENT, created_at: ago(2) },
    { id: "d0000000-0000-4000-8000-000000000002", phone: "055 111 22 34", created_by: AGENT, created_at: ago(1) }];
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
    check(!s.ctl.log.some((x) => /chat_messages/.test(x)), "no chat requests any more");
    db.registrations.push({ id: "d0000000-0000-4000-8000-000000000003", phone: "070 111 22 35", created_by: AGENT, created_at: new Date().toISOString() });
    s.ctl.log.length = 0;
    await hide(p, true); await p.waitForTimeout(21000); await hide(p, false); await p.waitForTimeout(2500);
    const rg = s.ctl.log.filter((x) => /registrations/.test(x) && /^GET/.test(x));
    check(rg.some((x) => /created_at=gte\./.test(x) && /order=created_at\.asc/.test(x)), "registrations: only the new rows: " + rg.join(" | "));
    await p.click('#tabs [data-tab="reg"]'); await p.waitForTimeout(400);
    check(/070 111 22 35/.test(await p.textContent("#main")), "the new registration is there");
    // a registration deleted on another phone (the realtime line was down): the count differs → the period again
    db.registrations = db.registrations.filter((x) => x.phone !== "050 111 22 33");
    s.ctl.log.length = 0;
    await hide(p, true); await p.waitForTimeout(21000); await hide(p, false); await p.waitForTimeout(2500);
    check(!/050 111 22 33/.test(await p.textContent("#main")) && /070 111 22 35/.test(await p.textContent("#main")), "a deletion elsewhere is noticed by the count: " + (await p.textContent("#main")).slice(0, 160));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
