// 22.12 (live, 11:50): the phone slept while a booking was on its way; on waking both limits of a write (25 s, 40 s) had run
// out and «not saved» was said although the server had taken it. After a sleep the answer gets ~15 s more; awake — 40 s as before.
const { L, start, txt } = require("../blk"), { check } = L;
module.exports = async () => {
  const run = async (mode) => {
    const db = L.seed(); db.appts = [];
    const x = await L.open(L.AGENT, { db, clock: "2026-12-22T08:00:00Z" });
    try {
      const p = x.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(800); await p.clock.runFor(1500);
      let go; const gate = new Promise((r) => (go = r)); let got = 0;
      await x.context.route("**/rest/v1/appts*", async (r) => { if (r.request().method() !== "POST") return r.fallback(); got = 1; await gate; return r.fallback(); });
      await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.fill("#f-line", "Aysel 050 111 22 33 sabah 21:00 İlkin"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(400);
      check(got, "on its way"); const bad = async () => /Serverlə əlaqə yoxdur/.test(await txt(p, "body"));
      if (mode === "awake") { await p.clock.runFor(24000); check(!(await bad()), "24 s: waiting"); await p.clock.runFor(2500); await p.waitForTimeout(300); check(await bad(), "awake: said at the 25 s limit of the request, as before"); go(); return; }
      if (mode === "sleep" || mode === "dead") await p.clock.fastForward(600000);   // the timers stood still, the clock ran on
      else { await p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }); await p.clock.runFor(39000); }
      await p.waitForTimeout(300); check(!(await bad()), mode + ": not «not saved» at once"); await p.clock.runFor(mode === "sleep" ? 5000 : 500);
      if (mode === "dead") { await p.clock.runFor(16000); await p.waitForTimeout(300); check(await bad(), "no answer after waking either: said"); go(); return; }
      go(); await p.waitForTimeout(600); await p.clock.runFor(60000); await p.waitForTimeout(500);
      check(!(await bad()) && db.appts.length === 1 && !/Aysel/.test(await p.evaluate(() => localStorage.getItem("ruqya.draft.v1") || "")), mode + ": the late answer is taken as saved");
    } finally { await x.close(); }
  };
  await run("awake"); await run("sleep"); await run("hidden"); await run("dead");
};
