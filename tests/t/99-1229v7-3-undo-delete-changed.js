// A booking deleted here («Geri al» 5 s), meanwhile a colleague moves it: «Geri al» put it back at its OLD time on this phone.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { rt: true, db: L.seed(), init: [() => { try { localStorage.setItem("ruqya.view", "list"); } catch (e) {} }] });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const a = s.db.appts[0], id = a.id, ev = '#main [data-act="view-appt"][data-id="' + id + '"]';
    await p.click(ev); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(400);
    Object.assign(a, { time: "16:00", updated_at: new Date(Date.now() + 1000).toISOString() }); s.ctl.rt("UPDATE", "appts", { ...a }, { id }); await p.waitForTimeout(400);
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(700);
    const t = await p.locator("#main .card.compact", { has: p.locator('[data-id="' + id + '"]') }).first().textContent();
    check(/16:00/.test(t), "«Geri al» shows it where the colleague put it: " + t);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
