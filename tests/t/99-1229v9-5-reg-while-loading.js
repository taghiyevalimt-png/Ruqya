// 29.12: «Qeydiyyat»: a number written (here or by a colleague) or deleted while the list was on its way from the server (a slow line)
// was wiped by the older answer: gone from the list and from the statistics for up to half an hour; a deleted one came back.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), mk = (phone, at) => ({ id: L.uuid(), phone, created_by: L.OWNER, created_at: at });
  Object.assign(db.appts[0], { date: "2026-12-28", created_at: "2026-12-28T08:00:00+00:00", updated_at: "2026-12-28T08:00:00+00:00" });
  const X = mk("050 234 11 11", "2026-12-28T08:00:00+00:00"), Y = mk("050 234 22 22", "2026-12-28T09:00:00+00:00"), Z = mk("050 234 33 33", "2026-12-28T10:00:00+00:00"); db.registrations = [X, Y, Z];
  const s = await L.open(null, { db, rt: true, clock: "2026-12-29T09:00:00Z" }); s.ctl.uid = L.AGENT;
  let slow = true, held = 0;
  await s.context.route(/rest\/v1\/registrations\?.*order=created_at\.desc/, async (r) => { if (!slow || r.request().method() !== "GET") return r.fallback(); slow = false; held++;
    const body = JSON.stringify(db.registrations); await new Promise((q) => setTimeout(q, 5000)); await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body }).catch(() => {}); });
  try {
    const p = s.page; await p.evaluate(([k, v]) => localStorage.setItem(k, v), [L.tokenKey, JSON.stringify(L.session(L.AGENT))]); await p.reload();
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.click('#tabs [data-tab="reg"]');
    for (let i = 0; i < 60 && !(s.ctl.rtJoined && held); i++) await p.waitForTimeout(100);
    // 1) at the start: a colleague writes one and deletes one
    const N = mk("050 234 44 44", "2026-12-29T09:00:05+00:00"); db.registrations.push(N); s.ctl.rt("INSERT", "registrations", N, null);
    db.registrations = db.registrations.filter((r) => r !== X); s.ctl.rt("DELETE", "registrations", null, { id: X.id });
    await p.waitForTimeout(6500); const main = () => p.textContent("#main");
    check(/050 234 22 22/.test(await main()), "the list came"); check(/050 234 44 44/.test(await main()), "a colleague's number written meanwhile is in the list"); check(!/050 234 11 11/.test(await main()), "a deleted one does not come back");
    // 2) waking up: a deletion missed while asleep → the list is read again; meanwhile an own number is written
    const hide = (h) => p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h);
    await hide(true); await p.clock.fastForward(300000); db.registrations = db.registrations.filter((r) => r !== Y); slow = true; held = 0; await hide(false);
    for (let i = 0; i < 60 && !held; i++) await p.waitForTimeout(100); check(held === 1, "the list is on its way");
    await p.fill("#reg-phone", "050 234 55 55"); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(1500); check(/050 234 55 55/.test(await main()) && db.registrations.length === 3, "written");
    await p.waitForTimeout(5000);
    check(/050 234 55 55/.test(await main()), "the own number is still in the list"); check(!/050 234 22 22/.test(await main()), "the one deleted while asleep is gone");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
