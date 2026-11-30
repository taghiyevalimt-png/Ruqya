// 30.11 (errors): the automatic sign-outs did not stop this phone's notices. «Çıxış» stopped them, but the sign-out
// after 7 days without use (meant for a lost phone, RISK S-09) and the sign-out when the sign-in cannot be renewed
// left the Android app's own check (and its open line) running with the old token — the lock screen kept showing
// patients' names — and every start of the app armed it again. Now every sign-out stops the notices on this device
// (they come back by themselves at the next sign-in: ntfAuto), and the start arms them only with a session.
// Also: the VIP / «mine» marks of the person signed out are forgotten.
const { open, check, SPEC, seed } = require("../lib");
const TOK = "d0000000-0000-4000-8000-0000000000ff";
const app = (tok) => { window.__cfg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 99, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)) };
  if (!sessionStorage.getItem("armed")) { localStorage.setItem("ruqya.ntok", tok); sessionStorage.setItem("armed", "1"); } };
const last = (p) => p.evaluate(() => ({ cfg: window.__cfg.slice(-1)[0] || null, all: window.__cfg, tok: localStorage.getItem("ruqya.ntok") }));
module.exports = async () => {
  // 1) opened after 8 days without use (Android app with notices on)
  {
    const s = await open(SPEC, { db: seed(), init: [(t) => { window.__cfg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 99, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)) };
      if (!sessionStorage.getItem("idle")) { localStorage.setItem("ruqya.ntok", t); localStorage.setItem("ruqya.seen", String(Date.now() - 8 * 24 * 3600e3)); sessionStorage.setItem("idle", "1"); } }, TOK] });
    try {
      const p = s.page; await p.waitForSelector("#l-mail", { timeout: 15000 }); await p.waitForTimeout(800);
      const st = await last(p);
      check(st.cfg && st.cfg.on === false && !st.tok, "idle sign-out: the app's notices are stopped and the token forgotten: " + JSON.stringify(st));
      await p.reload(); await p.waitForSelector("#l-mail", { timeout: 15000 }); await p.waitForTimeout(800);
      const st2 = await last(p);
      check(!st2.all.some((c) => c.on === true), "the next start (signed out) does not arm them again: " + JSON.stringify(st2.all));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // 2) the sign-in cannot be renewed (supabase-js signs out by itself)
  {
    const s = await open(SPEC, { db: seed(), clock: Date.now(), init: [app, TOK] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      check((await last(p)).all.some((c) => c.on === true), "signed in: the notices run");
      s.ctl.authDown = true; await p.clock.fastForward(2 * 3600e3);
      await p.waitForSelector("#l-mail", { timeout: 15000 }); await p.waitForTimeout(500);
      const st = await last(p);
      check(st.cfg && st.cfg.on === false && !st.tok, "sign-in ran out: the notices are stopped: " + JSON.stringify(st));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // 3) signed in again: the notices come back by themselves (the person had them on)
  {
    const db = seed(); db.notify = { prefs: { [SPEC]: { remind_min: 30, on_new: true } }, subs: [], devices: [] };
    const s = await open(SPEC, { db, init: [() => { window.__cfg = []; window.RuqyaApp = { setWidgetData() {}, version: () => 99, setLook() {}, notifyConfig: (j) => window.__cfg.push(JSON.parse(j)) }; }, null] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const st = await last(p);
      check(st.cfg && st.cfg.on === true && /^d0000000-/.test(st.cfg.token) && st.tok === st.cfg.token, "after signing in the notices are armed again: " + JSON.stringify(st));
    } finally { await s.close(); }
  }
};
