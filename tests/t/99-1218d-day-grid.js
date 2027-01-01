// 18.12 (round 7, c6): the day grid drawn from random days (property test, fixed seed).
// 1–8 specialists, 0–30 bookings each with random times and lengths (double times from old data included), live and
// expired reserves, «Satış edildi», cancelled / «Gəlmədi», breaks (part of the day, all day, repeating, a skipped day),
// very long names, a specialist chosen or not, widths 320 … 1280. For each drawn day:
//  - every booking that takes time (and only those) has exactly one block, in its specialist's column;
//  - a block stays inside its column; blocks of one column never cover each other;
//  - top / height follow the time and the length (1 px);
//  - the patient's name is not cut outside its block;
//  - each break of the day has one block per column it belongs to;
//  - the red line stands at «now»; the first view shows «now» (today); a live change keeps the scroll.
const L = require("../lib");
const errs = [], check = (c, m) => { if (!c) { errs.push(m); if (errs.length > 400) throw new Error("FAIL: too many: " + errs.slice(0, 20).join("\n")); } };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const NAMES = ["Aysel", "Rəşad Əliyev", "Gülnarə Məmmədova", "Abdulrəhmanzadə-Qasımbəyli Gülşən Məmmədhüseynqızı", "Ül", "Səbinə Hüseynova-Cəfərli", "Məhəmmədəmin", "Zərifə Ağamalıyeva Nüsrətqızı Bəşirova"];
const RNAMES = ["Əli", "İlkin", "Hacı Məhəmmədhüseyn", "Nurlan", "Elşən", "Fərid", "Rauf", "Səməd Abdulrəhmanzadə"];
const DAY = "2026-12-18", CLOCK = "2026-12-18T08:10:00Z", NOWM = 12 * 60 + 10;   // 12:10 in Baku
const pad = (n) => String(n).padStart(2, "0"), hm = (m) => pad(Math.floor(m / 60)) + ":" + pad(m % 60);
function scenario(seed) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)], db = L.seed(), now = "2026-12-15T08:00:00Z";
  const nr = 1 + Math.floor(R() * 8);
  db.readers = []; for (let i = 0; i < nr; i++) db.readers.push({ id: "aaaaaaaa-0000-4000-8000-0000000000" + pad(i + 1), name: RNAMES[i], archived: false, created_at: "2026-11-0" + (i + 1) + "T00:00:00Z", color: "#6e4b33", price: 0, share: 0 });
  db.appts = []; db.breaks = [];
  // the server refuses two bookings (or a live reserve) on one time; a «Satış edildi», a cancelled one and an old
  // reserve take no time, so they may stand on a booked time. «old» days (seed < 0): double times from old data.
  const old = seed < 0;
  const mk = (r, k, start, dur, st, dt) => db.appts.push({ id: L.uuid(), reader_id: r.id, date: dt || DAY, time: hm(start), duration: dur, name: pick(NAMES) + " " + k, phone: R() < 0.7 ? "050 " + (100 + k) + " 22 33" : "", price: 0, share: 0, note: "",
    settled: false, confirmed: R() < 0.3, place: R() < 0.2 ? "onlayn" : "ofis", follow: st === "sold" ? 3 : 0, service: "Ruqya", status: st === "sold" || st === "cancel" ? "cancel" : st === "dead" ? "hold" : st,
    hold_until: st === "hold" ? "2026-12-18T20:00:00Z" : st === "dead" ? "2026-12-18T07:00:00Z" : null, created_by: L.AGENT, created_at: now, updated_at: now });
  db.readers.forEach((r) => {
    let t = 8 * 60 + 15 * Math.floor(R() * 8), k = 0;
    const busy = R() < 0.4;
    while (true) {
      const dur = pick([30, 45, 60, 60, 90, 90, 120, 180]);
      t += 15 * Math.floor(R() * (busy ? 2 : 10));
      if (t + dur > 24 * 60) break;
      const x = R(); mk(r, k++, t, dur, x < 0.75 ? "wait" : x < 0.88 ? "paid" : "hold", R() < 0.05 ? "2026-12-19" : DAY);
      t += old && R() < 0.5 ? 15 * Math.floor(R() * dur / 15) : dur;
      if (k > 30) break;
    }
    const ng = Math.floor(R() * 5);
    for (let j = 0; j < ng; j++) { const dur = pick([30, 60, 90]), st = 8 * 60 + 15 * Math.floor(R() * ((24 * 60 - dur - 8 * 60) / 15 + 1)); mk(r, k++, st, dur, pick(["sold", "cancel", "noshow", "dead"])); }
  });
  const nb = Math.floor(R() * 4);
  for (let k = 0; k < nb; k++) {
    const kind = Math.floor(R() * 4), rid = R() < 0.5 ? null : pick(db.readers).id;
    const s = 8 * 60 + 30 * Math.floor(R() * 28), e = Math.min(24 * 60, s + 30 * (1 + Math.floor(R() * 4)));
    db.breaks.push({ id: L.uuid(), title: "Fasilə " + k + (R() < 0.4 ? " çox uzun bir fasilə adı" : ""), start_time: kind === 1 ? "08:00" : hm(s), end_time: kind === 1 ? "24:00" : hm(e === 1440 ? 1439 : e), reader_id: rid,
      days: kind === 2 ? [5] : null, skip: kind === 3 ? [DAY] : null, date_from: kind === 0 ? DAY : null, date_to: kind === 0 ? DAY : null, mday: null, created_at: now });
  }
  db.old = old;
  return db;
}
function expected(db, sel) {
  const live = (a) => a.status === "hold" ? a.hold_until > CLOCK : a.status === "cancel" ? a.follow >= 3 : a.status !== "noshow";
  return db.appts.filter((a) => a.date === DAY && live(a) && (!sel || a.reader_id === sel));
}
const run = async () => {
  errs.length = 0;
  const seeds = [11, 23, 37, 41, 59, 73, 88, -5, -17];
  const widths = [320, 360, 412, 768, 1280];
  let drawn = 0;
  for (let si = 0; si < seeds.length; si++) {
    const db = scenario(seeds[si]), W = widths[si % widths.length];
    const s = await L.open(L.OWNER, { db, rt: true, clock: CLOCK, viewport: { width: W, height: 740 } });
    try {
      const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      const grab = (selId) => p.evaluate(([DAYs, NOWMs]) => {
        const cal = document.getElementById("cal"); if (!cal) return { none: true };
        const ax = [...cal.querySelectorAll(".axis span")], t8 = ax.find((x) => x.textContent === "08:00"), t9 = ax.find((x) => x.textContent === "09:00");
        const pxm = (parseFloat(t9.style.top) - parseFloat(t8.style.top)) / 60;
        const cols = [...cal.querySelectorAll(".col")].map((c) => { const cr = c.getBoundingClientRect();
          return { id: c.getAttribute("data-id"), l: cr.left, r: cr.right, top: cr.top,
            evs: [...c.querySelectorAll(".ev")].map((e) => { const r = e.getBoundingClientRect(), b = e.querySelector("b"), br = b.getBoundingClientRect();
              return { id: e.getAttribute("data-id"), l: r.left, r: r.right, t: r.top, b: r.bottom, top: parseFloat(e.style.top), h: e.offsetHeight, name: b.textContent,
                vnm: e.classList.contains("vnm"), fs: parseFloat(getComputedStyle(b).fontSize), cutW: b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).textOverflow !== "ellipsis", nameOut: br.top < r.top - 1 || (b.clientHeight > 0 && br.top + b.scrollHeight > r.bottom + 3) }; }),
            brk: [...c.querySelectorAll(".brk")].map((e) => ({ id: e.getAttribute("data-id"), top: parseFloat(e.style.top), h: parseFloat(e.style.height) })),
            now: [...c.querySelectorAll(".nowline")].map((e) => ({ top: parseFloat(e.style.top), hidden: e.hidden })) }; });
        return { pxm, cols, maxSt: cal.scrollHeight - cal.clientHeight, st: cal.scrollTop, sl: cal.scrollLeft, d: cal.getAttribute("data-d") };
      }, [DAY, NOWM]);
      const verify = async (tag, selId) => {
        const g = await grab(selId); L.check(!g.none, tag + ": a grid is drawn");
        const want = expected(db, selId), wid = new Set(want.map((a) => a.id)), seen = {};
        for (const c of g.cols) for (const e of c.evs) {
          seen[e.id] = (seen[e.id] || 0) + 1;
          const a = db.appts.find((x) => x.id === e.id); L.check(a, tag + ": a block of an unknown booking");
          check(wid.has(e.id), tag + ": a block that should not be drawn: " + a.time + " " + a.status + " " + a.name);
          check(a.reader_id === c.id, tag + ": block in the wrong column: " + a.name);
          check(e.l >= c.l - 1 && e.r <= c.r + 1, tag + ": block outside its column: " + a.name + " " + JSON.stringify([e.l, e.r, c.l, c.r]));
          const m = +a.time.slice(0, 2) * 60 + +a.time.slice(3), endM = Math.min(m + a.duration, 1440);
          check(Math.abs(e.top - (m - 480) * g.pxm) <= 1, tag + ": top of " + a.time + " is " + e.top + ", want " + (m - 480) * g.pxm);
          check(Math.abs(e.h - Math.max((endM - m) * g.pxm - 2, 14)) <= 1.01, tag + ": height of " + a.time + "+" + a.duration + " is " + e.h);
          // a name that does not fit even at the smallest letter (6 px) shows its first line(s) — by design
          check(db.old || (!e.cutW && (!e.nameOut || e.fs <= 6)), tag + ": the name «" + a.name + "» (" + a.time + "+" + a.duration + ") is cut outside its block " + JSON.stringify(e));
        }
        for (const a of want) check(seen[a.id] === 1, tag + ": booking " + a.time + " " + a.status + " «" + a.name + "» has " + (seen[a.id] || 0) + " blocks");
        for (const c of g.cols) for (let i = 0; i < c.evs.length; i++) for (let j = i + 1; j < c.evs.length; j++) {
          const x = c.evs[i], y = c.evs[j], ow = Math.min(x.r, y.r) - Math.max(x.l, y.l), oh = Math.min(x.b, y.b) - Math.max(x.t, y.t);
          check(!(ow > 1 && oh > 1), tag + ": two blocks cover each other: «" + x.name + "» and «" + y.name + "»");
        }
        // breaks: each one of the day once in each of its columns, at its time
        const wd = 5;   // 18.12.2026 is a Friday
        for (const c of g.cols) {
          const bw = db.breaks.filter((b) => (!b.reader_id || b.reader_id === c.id) && (!b.date_from || b.date_from <= DAY) && (!b.date_to || b.date_to >= DAY) && !(b.skip && b.skip.includes(DAY)) && (!b.days || b.days.includes(wd)));
          check(c.brk.length === bw.length, tag + ": column " + c.id.slice(-2) + " has " + c.brk.length + " breaks, want " + bw.length);
          for (const b of bw) { const x = c.brk.find((y) => y.id === b.id); L.check(x, tag + ": break " + b.title + " missing");
            const sm = +b.start_time.slice(0, 2) * 60 + +b.start_time.slice(3), em = +b.end_time.slice(0, 2) * 60 + +b.end_time.slice(3);
            check(Math.abs(x.top - (sm - 480) * g.pxm) <= 1 && Math.abs(x.h - (Math.min(em, 1440) - sm) * g.pxm) <= 1, tag + ": break " + b.title + " at the wrong place"); }
          check(c.now.length === 1 && !c.now[0].hidden && Math.abs(c.now[0].top - (NOWM - 480) * g.pxm) <= 1, tag + ": the now-line: " + JSON.stringify(c.now));
        }
        drawn++;
        return g;
      };
      // 01.01.2027: a name is kept whole first (smaller letters); only one that would be under 9 px gets .nbr — «break-word», known to every browser
      if (si === 0) check(await p.evaluate(() => [...document.styleSheets].some((sh) => { try { return [...sh.cssRules].some((r) => /#cal \.ev\.nbr b/.test(r.selectorText || "") && r.style.overflowWrap === "break-word"); } catch (e) { return false; } })),
        "old browsers without «overflow-wrap:anywhere» break a long name in a block with «break-word»");
      const g0 = await verify("seed " + seeds[si] + " w" + W);
      // the first view of today shows «now» (an hour before it at the top)
      check(Math.abs(g0.st - Math.min((NOWM - 60 - 480) * g0.pxm, g0.maxSt)) <= 2, "seed " + seeds[si] + ": opened at " + g0.st);
      // a live change: the scroll stays
      await p.evaluate(() => { const c = document.getElementById("cal"); c.scrollTop = 200; });
      await p.waitForTimeout(200);
      const rec = { id: L.uuid(), reader_id: db.readers[0].id, date: DAY, time: "21:00", duration: 60, name: "Canlı Yazılış", phone: "", price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", status: "wait", hold_until: null, created_by: L.AGENT, created_at: "2026-12-18T08:09:00Z", updated_at: "2026-12-18T08:09:00Z" };
      db.appts.push(rec); s.ctl.rt("INSERT", "appts", rec);
      await p.waitForFunction((id) => !!document.querySelector('#cal .ev[data-id="' + id + '"]'), rec.id, { timeout: 8000 });
      await p.waitForTimeout(300);
      const g1 = await verify("seed " + seeds[si] + " after a live change");
      check(Math.abs(g1.st - 200) <= 2, "seed " + seeds[si] + ": the scroll stays after a live change: " + g1.st);
      // the list and the online list of the same day: each booking once (a cancelled one too, not a reserve that ran out), by time
      for (const v of ["list", "online"]) {
        await p.click('#top [data-act="view"][data-id="' + v + '"]'); await p.waitForTimeout(400);
        const got = await p.evaluate(() => [...document.querySelectorAll('#main .card .who[data-act="view-appt"]')].map((b) => b.getAttribute("data-id")));
        const want = db.appts.filter((a) => a.date === DAY && !(a.status === "hold" && a.hold_until <= CLOCK) && (v === "list" || a.place === "onlayn"));
        const cnt = {}; got.forEach((id) => { cnt[id] = (cnt[id] || 0) + 1; });
        for (const a of want) check(cnt[a.id] === 1, "seed " + seeds[si] + " " + v + ": «" + a.name + "» " + a.status + " shown " + (cnt[a.id] || 0) + " times");
        check(got.length === want.length, "seed " + seeds[si] + " " + v + ": " + got.length + " rows, want " + want.length);
        const tm = got.map((id) => db.appts.find((a) => a.id === id).time); check(tm.every((t, i) => !i || tm[i - 1] <= t), "seed " + seeds[si] + " " + v + ": by time");
      }
      await p.click('#top [data-act="view"][data-id="grid"]'); await p.waitForTimeout(500);
      // one specialist chosen
      if (db.readers.length > 1) {
        const rid = db.readers[db.readers.length - 1].id;
        await p.click('#cal .cal-foot .fn[data-id="' + rid + '"]'); await p.waitForTimeout(400);
        await verify("seed " + seeds[si] + " one chosen", rid);
      }
      // the list: every booking of the day (cancelled too, not an expired reserve) once
      await p.evaluate(() => { const b = document.querySelector('#cal .cal-foot .fn[aria-pressed="true"]') || null; if (b) b.click(); });
      check(!s.errors.length, "seed " + seeds[si] + ": no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  check(drawn >= 14, "days drawn: " + drawn);
  if (errs.length) { const u = {}; errs.forEach((m) => { const k = m.replace(/^seed -?\d+ [^:]*: /, "").replace(/«[^»]*»|\d+/g, "#").slice(0, 60); (u[k] = u[k] || []).push(m); }); Object.keys(u).forEach((k) => console.log(u[k].length + "x " + u[k][0].slice(0, 400))); } if (errs.length) throw new Error("FAIL (" + errs.length + "):\n" + errs.slice(0, 40).join("\n"));
};
module.exports = run;
