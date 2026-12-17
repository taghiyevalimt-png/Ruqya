// 18.12 (round 4, sync on bad networks and old phones):
//  A) a phone whose clock runs a day ahead: supabase-js compared the server's «expires_at» with the phone's clock, saw
//     every sign-in as expired and renewed it before each request — ≈40 renewals in 10 idle minutes (the sign-in server
//     then answers 429 and the person was signed out). Now the end is counted by the phone's clock: at most a few.
//  B) a renewal answered 429 (too many requests) signed the person out; it is kept like a 5xx and renewed later.
//  C) a token the server refuses (401 — the phone's clock behind) failed every «what changed» check silently until the
//     next full load (up to 3 hours); now the check starts a full load, which renews the sign-in.
//  D) localStorage refusing writes (full, QuotaExceededError): supabase-js took «no storage», did not read the saved
//     sign-in and showed the sign-in screen. Now the saved sign-in is read and the app works.
const L = require("../lib");
const { check } = L;
const signedIn = (p) => p.evaluate(() => !!localStorage.getItem("sb-ldkhdeehrrajvgrtieal-auth-token") && !document.querySelector("#login, input[type=password]"));
const ready = async (s) => { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500); for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250); };
module.exports = async () => {
  // A) clock a day ahead
  let s = await L.open(L.OWNER, { db: L.seed(), rt: true, clock: Date.now() + 26 * 3600e3 });
  try {
    const p = s.page; await ready(s);
    s.ctl.log.length = 0;
    for (let i = 0; i < 10; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(300); }
    const tok = s.ctl.log.filter((l) => /\/auth\/v1\/token/.test(l)).length;
    check(tok <= 2, "A: clock a day ahead — sign-in renewals in 10 quiet minutes: " + tok + " (was ≈40)");
    check(s.ctl.log.some((l) => /appts/.test(l)), "A: the checks still run");
    check(await signedIn(p), "A: still signed in");
    check(!s.errors.length, "A: no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // B) the renewal answered 429
  s = await L.open(L.OWNER, { db: L.seed(), rt: true, clock: Date.now() });
  try {
    const p = s.page; await ready(s);
    s.ctl.auth500 = 2; s.ctl.auth5xx = 429; s.ctl.log.length = 0;
    for (let i = 0; i < 4; i++) { await p.clock.fastForward(20 * 60000); await p.waitForTimeout(500); }
    check(s.ctl.log.some((l) => /grant_type=refresh_token/.test(l)), "B: a renewal was tried");
    check(await signedIn(p), "B: a 429 to the renewal does not sign the person out");
    await p.clock.fastForward(2 * 60000); await p.waitForTimeout(800);
    check(s.ctl.auth500 === 0 && await signedIn(p), "B: renewed later, still signed in");
    check(!s.errors.length, "B: no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // C) the server refuses the token (phone clock behind): a change made meanwhile still arrives within minutes
  s = await L.open(L.OWNER, { db: L.seed(), rt: true, clock: Date.now() });
  try {
    const p = s.page; await ready(s);
    await p.click('#tabs [data-tab="day"]').catch(() => {});
    s.ctl.expired = true;
    const a = s.db.appts[0]; a.name = "Yeni Adlı Pasiyent"; a.updated_at = new Date(Date.now() + 60e3).toISOString();
    s.ctl.log.length = 0;
    for (let i = 0; i < 8; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(400); }
    const txt = await p.textContent("#main");
    check(/Yeni Adlı Pasiyent/.test(txt), "C: a change made while the token was refused is on the screen within 8 minutes");
    check(!s.ctl.expired, "C: the sign-in was renewed");
    const n = s.ctl.log.filter((l) => /\/auth\/v1\/token/.test(l)).length;
    check(n <= 3, "C: renewals bounded: " + n);
    check(await signedIn(p), "C: still signed in");
    check(!s.errors.length, "C: no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // D) storage full: every write to localStorage is refused after the sign-in was saved
  s = await L.open(L.AGENT, { db: L.seed(), init: [() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (sessionStorage.getItem("seeded") && this === localStorage) throw new DOMException("full", "QuotaExceededError"); return o.call(this, k, v); }; }, null] });
  try {
    const p = s.page; await p.waitForTimeout(4000);
    check(await p.locator("#tabs:not([hidden])").isVisible(), "D: storage full — the saved sign-in is still used (not the sign-in screen)");
    check(s.ctl.log.some((l) => /GET \/rest\/v1\/appts/.test(l)), "D: the bookings are loaded");
    check(!s.errors.length, "D: no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
