// 22.12: ✅✅✅ in a cancelled booking's window: the counts on top were of the state before the tap («1 ləğv» on a sold one, none on a cancelled one).
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const db = seed(); Object.assign(db.appts[0], { status: "cancel", follow: 2 });
  const s = await open(OWNER, { db });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(300); await p.click('#main [data-act="view-appt"]'); await p.waitForTimeout(500);
    const g = () => p.evaluate(() => document.querySelector("#sheet .pglance").innerText), out = [await g()];
    for (let i = 0; i < 2; i++) { await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(900); out.push(await g()); }
    await p.click('#sheet [data-act="follow"][data-n="3"]'); await p.waitForTimeout(600); await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(500); out.push(await g());
    const want = [true, false, true, true], got = out.map((x) => /1 ləğv/.test(x));
    check(JSON.stringify(got) === JSON.stringify(want), "«1 ləğv» shown for cancel / sold / cancel / undone: " + JSON.stringify(out));
  } finally { await s.close(); }
};
