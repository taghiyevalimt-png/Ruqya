// 19.12 (round 10, helper 5 — owner 18:26: «проверь детально правильно ли работает статистика»): randomized property test of
// the statistics SCREEN against a reference written apart from the app (CLAUDE.md «Логика статистики» + BRIEF «Statistics
// rules»), on what the two static oracles (99-1123-stats-oracle, 99-1218-stats-oracle2) do not do:
//  * clocks at the edges: Friday 22:30 / 23:45 Baku (the last hours of a Saturday–Friday week), Saturday 00:10 Baku 02.01.2027 (a new
//    week, the January month began the day before — its first Friday), Thursday 04.02.2027 23:40 Baku (last day of the
//    January month: 1 Jan – 4 Feb);
//  * bookings written around Baku midnight (UTC the day before), on the Friday/Saturday edge of the week;
//  * «Satış edildi» (cancel + ✅✅✅ — Uğurlu), «Gəlmədi» + ✅✅✅ (stays Ləğv), reserves (never) and converted reserves (Yazdı
//    by booked_at), specialist-written (· in the sales table, counted in «Kim neçə seans yazıb»), hidden agent (nowhere),
//    removed author and no author («Adsız»), admins;
//  * THEN changes arriving from another phone (realtime) while the statistics are open — the kept results (stMemo) must
//    follow every one of them: ✅✅✅ pressed on a cancelled booking and un-pressed, a cancelled booking moved to another
//    week, a reserve converted, a hand correction's value changed (same number of corrections), an agent made a specialist,
//    an agent hidden from the statistics, a worker removed;
//  * the agent's own view and the specialist's «Sizə kim neçə seans yazıb».
// For every shown period: Yazdı / Uğurlu / Ləğv tiles and their ↑↓ (the period before; a running one cut to the same number
// of days, without whole-period hand corrections), every «Ümumi cədvəl» row and «Cəmi», «Xidmətlər üzrə» Cəmi, «Kim neçə
// seans yazıb» per person, and the Bugün tiles.
const L = require("../lib");
const { check, OWNER, AGENT, SPEC, R1, R2 } = L;

// ---------- calendar (owner): week Saturday–Friday, month = the calendar month (31.12) ----------
const ST_START = "2026-11-01", FIRSTM = 2026 * 12 + 10;
const ymd = (d) => d.toISOString().slice(0, 10);
const add = (d, n) => ymd(new Date(Date.parse(d + "T00:00:00Z") + n * 864e5));
const diff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const sat = (d) => { let x = d; while (dow(x) !== 6) x = add(x, -1); return x; };
const baku = (ms) => new Date(ms + 4 * 36e5);
const bakuDay = (iso) => ymd(baku(Date.parse(iso)));
const firstDay = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); // 31.12.2026 (owner): a statistics month is the calendar month (until then from its first Friday)
const block = (y, m) => { const t = new Date(Date.UTC(y, m, 1)); y = t.getUTCFullYear(); m = t.getUTCMonth(); const n = new Date(Date.UTC(y, m + 1, 1)); return { y, m, s: firstDay(y, m), end: add(firstDay(n.getUTCFullYear(), n.getUTCMonth()), -1) }; };
const blockOf = (d) => { const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1; const b = block(y, m); return b.s > d ? block(y, m - 1) : b; };
function periods(today) {
  const cw = sat(today), cm = blockOf(today);
  return { cweek: { s: cw, end: add(cw, 6) }, week: (o) => ({ s: add(cw, -7 * (o + 1)), end: add(cw, -7 * o - 1) }),
    cmonth: cm, month: (o) => { let b = block(cm.y, cm.m - 1); for (let i = 0; i < o; i++) { const pb = block(b.y, b.m - 1); if (pb.y * 12 + pb.m < FIRSTM) break; b = pb; } return b; },
    day: (o) => ({ s: add(today, -o), end: add(today, -o) }) };
}
function prevOf(r, sec, today) {
  let p = sec === "month" || sec === "cmonth" ? (() => { const b = block(+r.s.slice(0, 4), +r.s.slice(5, 7) - 2); return { s: b.s, end: b.end }; })() : { s: add(r.s, -7), end: add(r.s, -1) };
  // a running period is compared with the same number of its days; 19.12 (c5): when those days are the WHOLE period before
  // (this week on its Friday, a month on its last days) it is that period as its own page shows it — hand corrections too
  if (sec === "cweek" || sec === "cmonth") { const k = add(p.s, diff(r.s, today)); if (k < p.end) { p.end = k; p.part = true; } }
  return p;
}

// ---------- people ----------
const ID = (n) => "eeeeeeee-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
const A2 = ID(1), A3 = ID(2), SP2 = ID(3), HID = ID(4), AD2 = ID(5), GONE = ID(9);
const staff0 = () => [{ id: OWNER, name: "Admin", role: "admin" }, { id: AGENT, name: "Nurlana", role: "agent" }, { id: SPEC, name: "Əli", role: "specialist" },
  { id: A2, name: "Nərmin", role: "agent" }, { id: A3, name: "Asiya", role: "agent" }, { id: SP2, name: "İlkin", role: "specialist" },
  { id: HID, name: "Gizli", role: "agent", hide_stats: true }, { id: AD2, name: "Şəms", role: "admin" }]
  .map((x) => Object.assign({ want: null, created_at: "2026-09-01T00:00:00Z", hide_stats: false }, x));
const AUTHORS = [OWNER, AGENT, AGENT, A2, A2, A3, A3, SPEC, SP2, HID, AD2, GONE, null];
const SVC = ["Ruqya", "Ruqyə", null, "Hicama", "Hicamə", "Kombo", "Masaj", "Dr.Günel"];
const svcOf = (n) => (!n || n === "Ruqyə" ? "Ruqya" : n === "Hicamə" ? "Hicama" : n);

function gen(clock, seed) {
  let sd = seed; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648, pick = (a) => a[Math.floor(rnd() * a.length)];
  const nowMs = Date.parse(clock), today = bakuDay(clock), nowM = baku(nowMs).getUTCHours() * 60 + baku(nowMs).getUTCMinutes();
  const pats = Array.from({ length: 50 }, (_, i) => ({ name: "Xəstə " + i, phone: "050 3" + String(i).padStart(2, "0") + " 44 " + String(10 + i) }));
  const appts = [];
  for (let i = 0; i < 360; i++) {
    const date = add(today, Math.floor(rnd() * 84) - 70);
    let h, m, dur = pick([30, 60, 60, 90, 120]);
    do { h = 8 + Math.floor(rnd() * 13); m = pick([0, 30]); } while (date === today && Math.abs(h * 60 + m + dur - nowM) < 40);
    let st = pick(["wait", "wait", "wait", "wait", "cancel", "cancel", "noshow", "hold"]), follow = 0;
    if ((st === "cancel" || st === "noshow") && rnd() < 0.4) follow = 3; else if (st !== "hold") follow = Math.floor(rnd() * 3);
    // written before the session; a third of them at the edges of a Baku day (23:30–23:59 or 00:00–00:30 Baku)
    const back = Math.floor(rnd() * 20), edge = rnd();
    const minute = edge < 0.17 ? 23 * 60 + 30 + Math.floor(rnd() * 30) : edge < 0.34 ? Math.floor(rnd() * 30) : 9 * 60 + Math.floor(rnd() * 600);
    let cr = Date.parse(add(date, -back) + "T00:00:00Z") - 4 * 36e5 + minute * 6e4;
    cr = Math.min(cr, nowMs - 2 * 6e4);
    let booked = null;
    if (st === "wait" && rnd() < 0.12) booked = new Date(Math.min(nowMs - 6e4, cr + Math.floor(rnd() * 5) * 864e5 + 3 * 36e5)).toISOString();
    const pt = pick(pats), by = pick(AUTHORS);
    appts.push({ id: L.uuid(), reader_id: by === SPEC ? R1 : by === SP2 ? R2 : pick([R1, R2]), date, time: String(h).padStart(2, "0") + ":" + (m ? "30" : "00"), duration: dur,
      name: pt.name, phone: pt.phone, price: 0, share: 0, status: st, note: "", settled: false, service: pick(SVC), confirmed: false, place: "ofis", follow,
      created_by: by, created_at: new Date(cr).toISOString(), updated_at: new Date(cr).toISOString(),
      hold_until: st === "hold" ? new Date(nowMs + 2 * 864e5).toISOString() : null, booked_at: booked });
  }
  const P = periods(today), ed = (per, s, k, col, value) => ({ id: L.uuid(), kind: "sales", per, period_start: s, agent_id: k, col, value, updated_by: OWNER, updated_at: clock });
  const db = L.seed();
  Object.assign(db, { staff: staff0(), appts, stat_edits: [ed("week", P.week(0).s, A2, "a", 17), ed("week", P.week(1).s, AGENT, "b", 3), ed("month", P.month(0).s, A3, "a", 40), ed("week", P.cweek.s, AGENT, "a", 25)] });
  db.readers = [{ id: R1, name: "Əli", archived: false, created_at: "2026-09-01T00:00:00Z", color: "#c9a24a", price: 0, share: 0 }, { id: R2, name: "İlkin", archived: false, created_at: "2026-09-01T00:00:00Z", color: "#4a7fc9", price: 0, share: 0 }];
  return db;
}

// ---------- the reference (reads the database as it is NOW — after every change) ----------
function ref(db, clock) {
  const nowMs = Date.parse(clock), today = bakuDay(clock), nowM = baku(nowMs).getUTCHours() * 60 + baku(nowMs).getUTCMinutes();
  const S = {}; db.staff.forEach((x) => { S[x.id] = x; });
  const known = (k) => !!(k && S[k]), role = (k) => (known(k) ? S[k].role : ""), hidden = (k) => known(k) && !!S[k].hide_stats;
  const key = (k) => (known(k) ? k : "-"), name = (k) => (k === "-" ? "Adsız" : S[k].name);
  const A = db.appts.map((x) => {
    const sold = x.status === "cancel" && x.follow >= 3, gone = x.status === "noshow" || (x.status === "cancel" && !sold), hold = x.status === "hold";
    const st = +x.time.slice(0, 2) * 60 + +x.time.slice(3, 5), ended = x.date < today || (x.date === today && st + (x.duration || 90) <= nowM);
    return { by: x.created_by, k: key(x.created_by), rid: x.reader_id, date: x.date, hold, gone, done: !gone && !hold && ended, created: hold ? "" : bakuDay(x.booked_at || x.created_at), svc: svcOf(x.service) };
  });
  function calc(r, per, me, only) {   // only: the service filter of the screen ({name:1}) — hand corrections are not used then
    const sales = {}, sess = {}, sv = {}, day = { n: 0, u: 0, x: 0 };
    const row = (k) => sales[k] || (sales[k] = { a: 0, b: 0, d: 0 });
    db.staff.forEach((x) => { if (x.role === "agent" && !x.hide_stats && (!me || x.id === me)) row(x.id); });
    for (const a of A) {
      if (hidden(a.by) || (me && a.by !== me) || (only && !only[a.svc])) continue;
      if (r.s === r.end && a.date === r.s && !a.hold) { if (a.gone) day.x++; else { day.n++; if (a.done) day.u++; } }
      if (a.hold) continue;
      const inB = a.created >= r.s && a.created <= r.end, inD = a.date >= r.s && a.date <= r.end, inS = inD && a.done, inC = inD && a.gone;
      if (inB) sess[a.k] = (sess[a.k] || 0) + 1;
      if (role(a.k) === "specialist" || !(inB || inS || inC)) continue;
      const x = row(a.k), q = sv[a.svc] || (sv[a.svc] = { a: 0, b: 0, d: 0 });
      if (inB) { x.a++; q.a++; } if (inS) { x.b++; q.b++; } if (inC) { x.d++; q.d++; }
    }
    if (per && !r.part && !only) for (const e of db.stat_edits) {
      if (e.per !== per || e.period_start !== r.s || !known(e.agent_id) || role(e.agent_id) === "specialist" || hidden(e.agent_id) || (me && e.agent_id !== me) || (e.col !== "a" && e.col !== "b")) continue;
      row(e.agent_id)[e.col] = +e.value;
    }
    const T = { a: 0, b: 0, d: 0 }; for (const k in sales) { T.a += sales[k].a; T.b += sales[k].b; T.d += sales[k].d; }
    return { sales, sess, sv, day, T };
  }
  function spec(r, rid) {
    const by = {}, T = { a: 0, b: 0, d: 0 };
    for (const a of A) { if (a.rid !== rid || hidden(a.by) || a.hold) continue;
      const inB = a.created >= r.s && a.created <= r.end, inD = a.date >= r.s && a.date <= r.end, inS = inD && a.done, inC = inD && a.gone;
      if (!inB && !inS && !inC) continue; const x = by[a.k] || (by[a.k] = { a: 0, b: 0, d: 0 });
      if (inB) { x.a++; T.a++; } if (inS) { x.b++; T.b++; } if (inC) { x.d++; T.d++; } }
    return { by, T };
  }
  return { calc, spec, today, name, role, S };
}

// ---------- the screen ----------
const readScreen = (p) => p.evaluate(() => {
  const txt = (c) => c.textContent.replace(/\s+/g, " ").trim();
  const tb = (sel) => { const t = document.querySelector(sel + " table"); if (!t) return null;
    return { head: [...t.querySelectorAll("thead tr")].map((tr) => [...tr.cells].map(txt)), body: [...t.querySelectorAll("tbody tr")].filter((tr) => tr.cells.length > 1).map((tr) => [...tr.cells].map(txt)),
      foot: [...t.querySelectorAll("tfoot tr")].map((tr) => [...tr.cells].map(txt)), legend: (document.querySelector(sel + " .legend") || { textContent: "" }).textContent.trim() }; };
  const tiles = (sel) => [...document.querySelectorAll(sel)].map((d) => { const b = d.querySelector("b"), x = d.querySelector(".dlt"), t = x && x.getAttribute("title");
    return { v: b ? b.textContent.trim() : "", prev: t ? t.replace(/^.*:\s*/, "") : null }; });
  const hd = document.querySelector("#main .sthead .label");
  return { per: tiles("#main .pertot > div"), day: tiles("#main .todaysum:not(.pertot):not(.newret) > div"), big: tb('[data-st^="big-"]'), svc: tb('[data-st^="svc-"]'),
    sess: tb('[data-st^="sess-"]'), spag: tb('[data-st^="spag-"]'), cmp: (document.querySelector("#main .cmpnote") || { textContent: "" }).textContent,
    part: !!document.querySelector("#main .stpart"), label: hd ? hd.textContent : "" };
});
async function settle(p) {
  let last = "", same = 0;
  for (let i = 0; i < 80; i++) {
    await p.waitForTimeout(200);
    const s = JSON.stringify(await readScreen(p));
    if (/yüklənir|"part":true/.test(s)) { same = 0; continue; }
    if (s === last) { if (++same >= 2) return JSON.parse(s); } else same = 0;
    last = s;
  }
  return JSON.parse(last);
}
const num = (v) => (v == null || v === "" || v === "—" ? 0 : +String(v).replace(/\s/g, ""));

function compare(w, scr, R, Q, O, opt) {
  // tiles and ↑↓
  if (!opt.day) {
    check(scr.per.length === 3, w + "three tiles");
    if (Q) check(!!Q.part === /eyni sayda gün/.test(scr.cmp), w + "«eyni sayda gün» only when the period before is cut: " + scr.cmp);
    [["Yazdı", "a"], ["Uğurlu", "b"], ["Ləğv", "d"]].forEach(([lab, c], i) => {
      check(+scr.per[i].v === R.T[c], w + lab + " tile: app " + scr.per[i].v + ", reference " + R.T[c]);
      if (Q) check(+scr.per[i].prev === Q.T[c], w + lab + " ↑↓ (period before): app " + scr.per[i].prev + ", reference " + Q.T[c]);
    });
  } else check(scr.day.length === 3 && +scr.day[0].v === R.day.n && +scr.day[1].v === R.day.u && +scr.day[2].v === R.day.x, w + "Bugün tiles Seans/Uğurlu/Ləğv: app " + scr.day.map((x) => x.v) + ", reference " + [R.day.n, R.day.u, R.day.x]);
  // «Ümumi cədvəl»
  const nameKey = (nm) => (nm === "Adsız" ? "-" : Object.keys(O.S).find((k) => O.S[k].name === nm));
  const sub = scr.big.head[1], col = (lab) => sub.indexOf(lab) + 1, seen = {};
  for (const r of scr.big.body) { const k = nameKey(r[0]); seen[k] = 1;
    check(k !== undefined, w + "unknown row " + r[0]);
    if (O.role(k) === "specialist") { check(r[col("Yazdı")] === "·", w + r[0] + ": a specialist's sales numbers are «·»: " + r[col("Yazdı")]); continue; }
    const x = R.sales[k] || { a: 0, b: 0, d: 0 };
    check(num(r[col("Yazdı")]) === x.a && num(r[col("Uğurlu")]) === x.b && num(r[col("Ləğv")]) === x.d, w + "Ümumi cədvəl " + r[0] + " Yazdı/Uğurlu/Ləğv: app " + [r[col("Yazdı")], r[col("Uğurlu")], r[col("Ləğv")]] + ", reference " + [x.a, x.b, x.d]); }
  for (const k in R.sales) { const x = R.sales[k]; if (x.a + x.b + x.d) check(seen[k], w + "«" + O.name(k) + "» missing in Ümumi cədvəl (" + [x.a, x.b, x.d] + ")"); }
  const f = scr.big.foot[0];
  check(num(f[col("Yazdı")]) === R.T.a && num(f[col("Uğurlu")]) === R.T.b && num(f[col("Ləğv")]) === R.T.d, w + "Ümumi cədvəl Cəmi: app " + [f[col("Yazdı")], f[col("Uğurlu")], f[col("Ləğv")]] + ", reference " + [R.T.a, R.T.b, R.T.d]);
  // «Xidmətlər üzrə» Cəmi (letters from the legend)
  const ab = {}; scr.svc.legend.split(", ").forEach((z) => { const m = z.split(" — "); ab[m[0]] = m[1]; });
  const G = { "Yazdı": "a", "Uğurlu": "b", "Ləğv": "d" };
  scr.svc.head[1].forEach((h, i) => { const j = h.lastIndexOf(" "), c = G[h.slice(0, j)], sv = ab[h.slice(j + 1)];
    if (opt.edited && c !== "d") return;   // hand corrections are totals of every service
    const e = (R.sv[sv] || { a: 0, b: 0, d: 0 })[c]; check(num(scr.svc.foot[0][i + 1]) === e, w + "Xidmətlər Cəmi " + h + ": app " + scr.svc.foot[0][i + 1] + ", reference " + e); });
  // «Kim neçə seans yazıb»
  for (const r of scr.sess.body) { const k = nameKey(r[0]), e = R.sess[k] || 0; check(num(r[r.length - 1]) === e, w + "Kim neçə seans yazıb " + r[0] + ": app " + r[r.length - 1] + ", reference " + e); }
  for (const k in R.sess) if (!opt.me || k === opt.me) check(scr.sess.body.some((r) => nameKey(r[0]) === k), w + "«" + O.name(k) + "» missing in Kim neçə seans yazıb");
}

async function look(p, w, db, clock, sec, r, opt = {}) {
  const O = ref(db, clock), per = sec === "day" ? "day" : sec === "cweek" || sec === "week" ? "week" : "month";
  const scr = await settle(p), R = O.calc(r, per, opt.me, opt.only);
  let Q = null;
  if (sec !== "day") { const pv = prevOf(r, sec, O.today); if (pv.end >= ST_START) { Q = O.calc(pv, pv.part ? null : per, opt.me, opt.only); Q.part = !!pv.part; } }
  const edited = !opt.only && db.stat_edits.some((e) => e.per === per && e.period_start === r.s);
  compare(w + " " + sec + " " + r.s + "…" + r.end + ": ", scr, R, Q, O, { day: sec === "day", me: opt.me, edited });
  return scr;
}

async function ownerRun(clock, seed, dyn) {
  const db = gen(clock, seed), today = bakuDay(clock), P = periods(today), w0 = clock;
  const s = await L.open(OWNER, { db, clock, rt: !!dyn, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
    if (dyn) for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
    await L.goSec(p, "today"); await look(p, w0, s.db, clock, "day", P.day(0));
    await p.click('#main .sthead [data-act="st-tday"][data-n="-1"]'); await look(p, w0, s.db, clock, "day", P.day(1));
    await L.goSec(p, "cweek"); await look(p, w0, s.db, clock, "cweek", P.cweek);
    for (let o = 0; o < 3; o++) { await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await look(p, w0, s.db, clock, "week", P.week(o)); }
    await L.goSec(p, "cmonth"); await look(p, w0, s.db, clock, "cmonth", P.cmonth);
    await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await look(p, w0, s.db, clock, "month", P.month(0));
    if (dyn) {
      // ---------- changes from another phone while «Keçən həftə» / «Bu həftə» are open ----------
      const nowIso = () => new Date(Date.parse(clock) + 60000).toISOString();
      const lw = P.week(0), cw = P.cweek;
      let only = null;
      const both = async (tag) => {
        await L.goSec(p, "cweek"); await look(p, w0 + " after «" + tag + "»", s.db, clock, "cweek", cw, { only });
        await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await look(p, w0 + " after «" + tag + "»", s.db, clock, "week", lw, { only });
      };
      const upd = async (rec, ch) => { const old = { ...rec }; Object.assign(rec, ch, { updated_at: nowIso() }); s.ctl.rt("UPDATE", "appts", { ...rec }, { id: old.id }); await p.waitForTimeout(700); };
      await L.goSec(p, "cweek"); await settle(p); await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await settle(p);
      // 1) ✅✅✅ pressed on a cancelled booking of last week, then un-pressed
      const cx = s.db.appts.find((a) => a.status === "cancel" && a.follow < 3 && a.date >= lw.s && a.date <= lw.end && (a.created_by === AGENT || a.created_by === A3));
      check(cx, "data: a cancelled booking of last week by an agent");
      await upd(cx, { follow: 3 }); await both("✅✅✅ pressed");
      await upd(cx, { follow: 2 }); await both("✅✅✅ un-pressed");
      // 2) a cancelled booking of last week moved to a day of this week
      const mv = s.db.appts.find((a) => a.status === "cancel" && a.follow < 3 && a.date >= lw.s && a.date <= lw.end && a.id !== cx.id && a.created_by !== HID);
      await upd(mv, { date: add(cw.s, 1) }); await both("cancelled booking moved to this week");
      // 3) a reserve converted now (Yazdı today, by booked_at)
      const hd = s.db.appts.find((a) => a.status === "hold" && a.date >= today && (a.created_by === AGENT || a.created_by === A2));
      if (hd) { await upd(hd, { status: "wait", booked_at: nowIso(), hold_until: null }); await both("reserve converted"); }
      // 4) a hand correction's value changed (same number of corrections)
      const e0 = s.db.stat_edits.find((e) => e.per === "week" && e.period_start === lw.s);
      e0.value = 23; e0.updated_at = nowIso(); s.ctl.rt("UPDATE", "stat_edits", { ...e0 }, { id: e0.id }); await p.waitForTimeout(700); await both("correction value changed");
      // 5) an agent made a specialist; 6) an agent hidden; 7) a worker removed (the app reads the staff again)
      const st = (id) => s.db.staff.find((x) => x.id === id);
      st(A2).role = "specialist"; s.ctl.rt("UPDATE", "staff", {}, {}); await p.waitForTimeout(1800); await both("Nərmin made a specialist");
      st(A3).hide_stats = true; s.ctl.rt("UPDATE", "staff", {}, {}); await p.waitForTimeout(1800); await both("Asiya hidden");
      s.db.staff = s.db.staff.filter((x) => x.id !== AGENT); s.ctl.rt("DELETE", "staff", {}, { id: AGENT }); await p.waitForTimeout(1800); await both("Nurlana removed");
      // 8) the service filter (Hicama + Masaj), then ✅✅✅ pressed and a booking moved while it is on, then «Hamısı»
      await L.goSec(p, "cweek"); await settle(p);
      await p.click('#main [data-act="st-svc"][data-id="Hicama"]'); await settle(p); await p.click('#main [data-act="st-svc"][data-id="Masaj"]');
      only = { Hicama: 1, Masaj: 1 }; await both("filter Hicama + Masaj");
      const cy = s.db.appts.find((a) => a.status === "cancel" && a.follow < 3 && a.date >= lw.s && a.date <= lw.end && (a.service === "Hicamə" || a.service === "Hicama" || a.service === "Masaj") && a.created_by !== HID);
      if (cy) { await upd(cy, { follow: 3 }); await both("filtered: ✅✅✅ pressed"); await upd(cy, { service: "Ruqya" }); await both("filtered: the service changed to Ruqya"); }
      await L.goSec(p, "cweek"); await settle(p); await p.click('#main [data-act="st-svc"][data-id=""]'); only = null; await both("filter off");
    }
    check(!s.errors.length, w0 + " page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
}

async function agentRun(clock, seed) {
  const db = gen(clock, seed), today = bakuDay(clock), P = periods(today);
  const s = await L.open(AGENT, { db, clock });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
    await L.goSec(p, "today"); await look(p, "agent " + clock, s.db, clock, "day", P.day(0), { me: AGENT });
    await L.goSec(p, "cweek"); await look(p, "agent " + clock, s.db, clock, "cweek", P.cweek, { me: AGENT });
    await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await look(p, "agent " + clock, s.db, clock, "week", P.week(0), { me: AGENT });
    check(!s.errors.length, "agent page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
}

async function specRun(clock, seed) {
  const db = gen(clock, seed), O = ref(db, clock), P = periods(O.today);
  const s = await L.open(SPEC, { db, clock });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
    const chk = async (tag, r) => { const scr = await settle(p), E = O.spec(r, R1), w = "specialist " + clock + " " + tag + " " + r.s + "…" + r.end + ": ";
      const nm = (k) => (k === "-" ? "Adsız" : O.S[k].name);
      for (const k in E.by) { const row = scr.spag.body.find((x) => x[0] === nm(k)) || [];
        check(num(row[1]) === E.by[k].a && num(row[2]) === E.by[k].b && num(row[3]) === E.by[k].d, w + nm(k) + ": app " + row.slice(1) + ", reference " + [E.by[k].a, E.by[k].b, E.by[k].d]); }
      const f = scr.spag.foot[0]; check(num(f[1]) === E.T.a && num(f[2]) === E.T.b && num(f[3]) === E.T.d, w + "Cəmi: app " + f.slice(1) + ", reference " + [E.T.a, E.T.b, E.T.d]); };
    await L.goSec(p, "cweek"); await chk("Bu həftə", P.cweek);
    await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await chk("Keçən həftə", P.week(0));
    await L.goSec(p, "cmonth"); await chk("Bu ay", P.cmonth);
    check(!s.errors.length, "specialist page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
}

module.exports = async () => {
  await ownerRun("2026-12-25T18:30:00Z", 7, true);    // Friday 22:30 Baku — the last hours of the week 19–25 December
  await ownerRun("2027-01-01T20:10:00Z", 19, false);  // Saturday 00:10 Baku 02.01.2027 — a new week; January began on Friday 01.01
  await ownerRun("2027-02-04T19:40:00Z", 31, false);  // Thursday 23:40 Baku — the last day of the January month (1 Jan – 4 Feb)
  await agentRun("2027-01-01T20:10:00Z", 43);
  await specRun("2026-12-25T19:45:00Z", 55);          // Friday 23:45 Baku
};
