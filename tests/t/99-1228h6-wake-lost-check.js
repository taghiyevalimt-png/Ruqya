// 28.12: a phone wakes up, its «what changed» check gets no answer (the network is not there yet) or its answer is thrown away
// (a booking saved at that moment). The person then saves something of his own: the newest change seen moves on, and a booking
// moved to tomorrow on another phone while this one slept stayed at its old day here — tomorrow looked empty at 19:30.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const how of ["no answer", "answer thrown away"]) {
    const tag = how + ": ", now = Date.now(), iso = (ms) => new Date(ms).toISOString(), t = L.bakuToday();
    const db = L.seed(), b = Object.assign({}, db.appts[0], { duration: 90, created_by: L.OWNER, created_at: iso(now - 6e7), updated_at: iso(now - 36e5) }); db.appts.length = 0;
    const A = Object.assign({}, b, { id: L.uuid(), name: "Köçən Pasiyent", phone: "050 234 56 78", date: L.bakuToday(5), time: "19:30" });
    const M = Object.assign({}, b, { id: L.uuid(), name: "Mənim Pasiyent", phone: "055 234 56 78", date: t, time: "23:00", duration: 60, created_by: L.AGENT });
    db.appts.push(A, M);
    let s; const hooks = { after: (ty, tb, row, old) => { if (s && s.ctl.rt) s.ctl.rt(ty, tb, row, old); } };
    s = await L.open(L.AGENT, { db, rt: true, hooks, clock: t + "T06:00:00Z" });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 });
      for (let i = 0; i < 60 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
      await p.waitForTimeout(5500);   // the first check after the live line came up
      const hide = (h) => p.evaluate((x) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, h);
      await hide(true); await p.clock.fastForward(300000); await p.waitForTimeout(500);
      // meanwhile, on another phone: moved to tomorrow; nothing of it reaches the sleeping phone
      A.date = L.bakuToday(1); A.updated_at = iso(now - 6e5);
      let slow = how !== "no answer", held = 0;
      await s.context.route(/rest\/v1\/appts\?.*updated_at=gt/, async (r) => { if (slow) { slow = false; held++; await new Promise((q) => setTimeout(q, 3000)); } return r.fallback(); });
      if (how === "no answer") s.ctl.offline = true;
      await hide(false); await p.waitForTimeout(1200); s.ctl.offline = false;
      // the person's own change: its echo comes by the live line
      await p.click('#cal [data-act="view-appt"][data-id="' + M.id + '"]'); await p.click('#sheet [data-act="conf"]');
      for (let i = 0; i < 40 && !M.confirmed; i++) await p.waitForTimeout(150);
      check(db.appts.find((x) => x.id === M.id).confirmed, tag + "the own change is saved");
      check(how === "no answer" || held === 1, tag + "the check was on its way");
      await p.waitForTimeout(3500); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
      for (let i = 0; i < 7; i++) { await p.clock.runFor(60000); await p.waitForTimeout(400); }
      await p.click('#top [data-act="shift"][data-n="1"]'); await p.waitForTimeout(900);
      const seen = await p.locator('#cal[data-d="' + L.bakuToday(1) + '"] .ev[data-id="' + A.id + '"]').count();
      check(seen === 1, tag + "tomorrow's booking of 19:30 is on the calendar");
      check(!s.errors.length, tag + "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
};
