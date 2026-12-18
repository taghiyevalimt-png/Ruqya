// 18.12 (c7) (owner: «стабильность, плавность и скорость… особенно для самых старых телефонов»). Statistika on a centre
// with a year of bookings, on an old phone:
//  1. every drawing of a period counted the same numbers again — «Ümumi cədvəl», «Xidmətlər», the tiles and the
//     comparison each went through ALL bookings (and again at every switch Bu həftə ↔ Bu ay). Now the results are kept
//     while nothing they depend on changes: switching back to a period already seen goes through the bookings far fewer times;
//     a change of the data counts again (the numbers follow it);
//  2. going back a month (ensureLoaded) searched the whole list for each row read (3–6 s a month on an old phone with a
//     year read back): now one pass (static check of the code + the numbers after going back are right);
//  3. the saved copy on the phone took every older month read back (millions of letters with a year: did not fit, and
//     was turned into text again at every save) although the next start drops those days: now not written.
const L = require("../lib");
const { check } = L;
const fs = require("fs"), path = require("path");
module.exports = async () => {
  const src = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  const el = /function ensureLoaded\(\)\{[\s\S]*?\n\}/.exec(src);
  check(el && !/forEach\(function\(x\)\{upsertBy\(/.test(el[0]), "ensureLoaded does not search the whole list once per row read");
  const db = L.seed(); db.appts = [];
  const rids = [L.R1, L.R2], ags = [L.AGENT, L.OWNER];
  let sd = 11; const rnd = () => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const start = Date.parse("2027-03-01T12:00:00Z");
  for (let i = 0; i < 3000; i++) {
    const d = new Date(start + Math.floor(rnd() * 270) * 864e5), ds = d.toISOString().slice(0, 10), pn = Math.floor(rnd() * 400), st = rnd() < 0.12 ? "cancel" : "wait";
    const cr = new Date(+d - Math.floor(rnd() * 10) * 864e5 - 3 * 3600e3).toISOString();
    db.appts.push({ id: L.uuid(), reader_id: rids[i % 2], date: ds, time: String(9 + (i % 9)).padStart(2, "0") + ":00", duration: 60, name: "Pasiyent " + pn, phone: "050" + String(1000000 + pn * 37), price: 0, share: 0, status: st, note: "", settled: false, service: i % 3 ? "Ruqya" : "Hicama", confirmed: false, place: "ofis", follow: 0, hold_until: null, created_by: ags[i % 2], created_at: cr, updated_at: cr });
  }
  const init = [() => { const f0 = Array.prototype.forEach; window.__big = 0; Array.prototype.forEach = function () { if (this && this.length >= 300) window.__big++; return f0.apply(this, arguments); }; }];
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2027-11-15T10:00:05Z", viewport: { width: 360, height: 640 }, init });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(2500);
    for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400);
    await L.goSec(p, "cmonth"); await p.waitForTimeout(500); await L.goSec(p, "cweek"); await p.waitForTimeout(500);
    const text = () => p.evaluate(() => document.getElementById("main").innerText);
    const w0 = await text();
    // 1. Bu ay and Bu həftə again: nothing changed
    await p.evaluate(() => { window.__big = 0; });
    await L.goSec(p, "cmonth"); await p.waitForTimeout(300); await L.goSec(p, "cweek"); await p.waitForTimeout(300);
    const n = await p.evaluate(() => window.__big);
    check(n <= 6, "switching back to periods already drawn goes through the bookings only a few times (was 16): " + n);
    check(await text() === w0, "the same numbers as before");
    // a change of the data is counted at once
    const yz = (t) => +((/\n(\d+)\nYAZDI/i.exec(t) || [])[1]);
    const a0 = yz(w0), now = "2027-11-15T10:00:30Z";   // the page's clock
    const rec = { id: L.uuid(), reader_id: L.R1, date: "2027-11-20", time: "12:00", duration: 60, name: "Yeni", phone: "0501112233", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, hold_until: null, created_by: L.AGENT, created_at: now, updated_at: now };
    s.db.appts.push(rec); s.ctl.rt("INSERT", "appts", rec); await p.waitForTimeout(1200);
    const a1 = yz(await text());
    check(a0 > 0 && a1 === a0 + 1, "a booking written now is counted in «Yazdı» of this week: " + a0 + " → " + a1);
    // 2./3. going back three months, then the saved copy
    const save = async () => { await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; }); await p.waitForTimeout(300);
      return p.evaluate(() => { const o = JSON.parse(localStorage.getItem("ruqya.cache.v1") || "null"); return o && o.s && o.s.appts ? o.s.appts.map((a) => a.date).sort()[0] : null; }); };
    await p.clock.fastForward(30000); await p.waitForTimeout(3500);
    const first0 = await save();
    await L.goSec(p, "month");
    // 18.12 (c10): a tap on ‹ marks itself first and the month is drawn right after that frame — wait for the frame
    const frame = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30))));
    await frame();
    for (let i = 0; i < 3; i++) { await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await frame(); for (let k = 0; k < 60 && await p.evaluate(() => !!document.querySelector("#main .stpart")); k++) await p.waitForTimeout(100); }
    const back = await text();
    check(/Keçən ay — Iyul 2027/i.test(back) && !/natamamdır/.test(back), "three months back: July 2027 drawn with its data read: " + back.slice(0, 80));
    // the numbers of July: «Yazdı» = written in the month (independent count)
    const yzj = s.db.appts.filter((a) => { const c = new Date(Date.parse(a.created_at) + 4 * 3600e3).toISOString().slice(0, 10); return c >= "2027-07-02" && c <= "2027-08-05" && a.created_by === L.AGENT || c >= "2027-07-02" && c <= "2027-08-05" && a.created_by === L.OWNER; }).length;
    check(yz(back) === yzj, "July «Yazdı» = the bookings written in it: " + yz(back) + " / " + yzj);
    await p.clock.fastForward(30000); await p.waitForTimeout(3500);
    const first1 = await save();
    check(first0 && first1 && first1 >= first0, "the saved copy does not take the months read back (its first day " + first0 + " → " + first1 + ")");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
