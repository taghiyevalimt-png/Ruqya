// 02.01.2027 (r9): a booking form with typing in it, then «+» of the phone's widget: «Yazılanlar saxlanıldı. «Geri aç» ilə qaytarmaq
// olar» — but the new empty form closed, and «Yadda saxlanmayan qəbul» with «Geri aç» was nowhere (on a day other than today for as
// long as nothing else changed). The same when a colleague's change came in while an empty form stood open over that box.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.AGENT, { clock: "2027-01-20T09:10:00Z", rt: true });
  try {
    const p = s.page; await p.locator("#cal").waitFor({ timeout: 30000 });
    for (let i = 0; i < 80 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    const tap = async (q) => { await p.evaluate((x) => document.querySelector(x).click(), q); await p.clock.runFor(700); await p.waitForTimeout(150); };
    const box = () => p.evaluate(() => { const b = document.querySelector("#main .draftbox"); return b ? b.textContent : ""; });
    await tap("#fab"); await p.fill("#f-name", "Yazılan Ad");
    await p.evaluate(() => window.ruqyaOpen("2027-01-23", true)); await p.clock.runFor(700); await p.waitForTimeout(150);
    check(await p.inputValue("#f-name") === "", "the widget opened a new, empty form");
    await tap('#sheet [data-act="close"]');
    check(/Yazılan Ad/.test(await box()), "1. the empty form closed: the typing put aside is offered: " + await box());
    await tap("#fab");
    const a = s.db.appts[0]; Object.assign(a, { date: "2027-01-23", note: "dəyişdi", updated_at: "2027-01-20T09:20:00Z" }); s.ctl.rt("UPDATE", "appts", a, { id: a.id });
    await p.waitForTimeout(400); await p.clock.runFor(3000); await p.waitForTimeout(300);
    check(await p.evaluate(() => !!document.querySelector("#cal .ev")), "the colleague's change is drawn behind the form");
    await tap('#sheet [data-act="close"]');
    check(/Yazılan Ad/.test(await box()), "2. a change came in behind an empty form: still offered after closing it: " + await box());
    await tap('#main [data-act="draft-open"]');
    check(await p.inputValue("#f-name") === "Yazılan Ad", "«Geri aç» brings the typing back");
    check(!s.errors.length, "page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
