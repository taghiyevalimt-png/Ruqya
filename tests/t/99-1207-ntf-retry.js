// 07.12 (deep check): one failed load of the notification settings (ruqya_notify_get — a weak network at start, a busy
// server) was never tried again until the page was reloaded: ntf.err stayed true, so ntfAuto never ran. After any sign-out
// (which forgets this phone's token) and the next sign-in, the Android app's notices then stayed off for the whole
// session, and Ayarlar → Bildirişlər showed «Yüklənmədi» for ever. Now the load is tried again by itself (30 s, and at
// once when the internet comes back).
const { open, check, SPEC, seed } = require("../lib");
const stub = () => { window.__cfg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 99, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)) }; };
const cfgs = (p) => p.evaluate(() => window.__cfg);
module.exports = async () => {
  // 1) the first load fails: the notices still come on by themselves a little later
  {
    const db = seed(); db.notify = { prefs: { [SPEC]: { remind_min: 30, on_new: true } }, subs: [], devices: [] };
    const s = await open(SPEC, { db, clock: Date.now(), failRpc: { ruqya_notify_get: 1 }, init: [stub, null] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      check(!(await cfgs(p)).some((c) => c.on === true), "the failed load did not arm anything yet");
      check(s.ctl.log.filter((x) => /ruqya_notify_get/.test(x)).length === 1, "one load so far: " + s.ctl.log.filter((x) => /notify_get/.test(x)).join(","));
      await p.clock.fastForward(31000); await p.waitForTimeout(1500);
      const all = await cfgs(p);
      check(all.some((c) => c.on === true && /^d0000000-/.test(c.token)), "tried again by itself: the notices are armed: " + JSON.stringify(all));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // 2) offline at start: the settings come back as soon as the internet does (no waiting)
  {
    const db = seed(); db.notify = { prefs: { [SPEC]: { remind_min: 30, on_new: true } }, subs: [], devices: [] };
    const s = await open(SPEC, { db, failRpc: { ruqya_notify_get: 1 }, init: [stub, null] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      check(!(await cfgs(p)).some((c) => c.on === true), "nothing armed after the failure");
      await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(2000);
      check((await cfgs(p)).some((c) => c.on === true), "the internet is back: loaded again at once and armed");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
