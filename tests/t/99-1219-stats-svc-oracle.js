// 19.12 (round 9, F2 — owner 16:34: «в статистике … фильтр по xidmət: когда выбрали xidmət, во всех статистиках где есть про
// xidmət, только про эти xidmət показывало; только в приложении, в PDF и Excel ничего не менять»): an INDEPENDENT check of the
// service filter of the statistics screen, written from the round-9 SPEC alone (not from the app's code), on the base of the
// second statistics oracle (99-1218-stats-oracle2.js: the same calendar, data generator and screen reader).
//
// What the filter means here (the rules this oracle checks):
//  * a booking belongs to a service by its name mapped like the app's old names: empty → «Ruqya», «Ruqyə» → «Ruqya»,
//    «Hicamə» → «Hicama»; an old service («Psixoloq») stays its own name;
//  * with services chosen, EVERY booking-based number of the screen counts only bookings of those services: the Bugün tiles
//    (Seans / Uğurlu / Ləğv), Yazdı / Uğurlu / Ləğv tiles and their ↑↓ (the period before, filtered the same way, cut to the same
//    number of days for a running period), «Kim neçə seans yazıb», «Ümumi cədvəl» (sales, services, places, «Uğurlu seans»),
//    «Xidmətlər üzrə statistika» (only the chosen services' columns), an agent's own view and a specialist's «Sizə kim neçə
//    seans yazıb»;
//  * NEW vs RETURNING (decision of this oracle, from «только про эти xidmət показывало»): WHO is counted is filtered — the
//    patients with a finished booking of a chosen service in the period — but whether such a patient is new or returning
//    depends on the patient's WHOLE history (all services): a patient who came for Ruqya last month and for Masaj now is
//    a returning patient also under «Masaj». (When the app differs, the message says whether it matches the other reading,
//    «first visit among the chosen services only».)
//  * hand corrections (stat_edits) are totals without a service: while filtered they are NOT applied (also not in ↑↓), the
//    pencil cells (st-edit) are not offered, and one hint line «Yalnız: … · əl ilə düzəlişlər nəzərə alınmır» is shown;
//  * the chips: «Hamısı» + SERVICES in order (+ «Psixoloq» when the shown period has sessions of it), aria-pressed; multi-select;
//    kept in localStorage «ruqya.stsvc» (unknown names dropped); none in «Qeydiyyat»; switching asks nothing from the server;
//  * Excel and PDF ignore the filter completely (cell by cell = the unfiltered rules, with corrections).
// Clocks: Saturday 19.12.2026 00:30 Baku (a new Saturday–Friday week began 30 minutes ago; UTC still Friday) and Friday
// 01.01.2027 23:30 Baku (the last half hour of a week; the January month began that day — its first Friday).
// Runs against whatever copy the runner points at (the page is that copy's index.html).
const zlib = require("zlib");
const L = require("../lib");
const { check, OWNER, AGENT, SPEC } = L;

function unzip(buf) { const files = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) { const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + nlen).toString("utf8"), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize);
    files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize; }
  return files; }
const unx = (t) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

// ---------- calendar (owner): week Saturday–Friday, month = the calendar month (31.12) ----------
const ST_START = "2026-11-01", FIRSTM = 2026 * 12 + 10;
const ymd = (d) => d.toISOString().slice(0, 10);
const add = (d, n) => ymd(new Date(Date.parse(d + "T00:00:00Z") + n * 864e5));
const diff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const sat = (d) => add(d, -((dow(d) - 6 + 7) % 7));
const bakuDay = (iso) => ymd(new Date(Date.parse(iso) + 4 * 36e5));
const firstDay = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); // 31.12.2026 (owner): a statistics month is the calendar month (until then from its first Friday)
const block = (y, m) => { if (m < 0) { y--; m += 12; } if (m > 11) { y++; m -= 12; } const s = firstDay(y, m), n = firstDay(m === 11 ? y + 1 : y, (m + 1) % 12); return { y, m, s, end: add(n, -1) }; };
const blockOf = (d) => { const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1; let b = block(y, m); if (b.s > d) b = block(y, m - 1); return b; };
function periods(today) {
  const cm = blockOf(today), cw = sat(today);
  return { today: (o) => ({ s: add(today, -o), end: add(today, -o) }),
    cweek: { s: cw < ST_START ? ST_START : cw, end: add(cw, 6) },
    week: (o) => { let s = add(cw, -7 - 7 * o); if (s < ST_START) s = ST_START; return { s, end: add(s, 6) }; },
    cmonth: cm,
    month: (o) => { let b = block(cm.y, cm.m - 1); for (let i = 0; i < o; i++) { const pb = block(b.y, b.m - 1); if (pb.y * 12 + pb.m < FIRSTM) break; b = pb; } return b; } };
}
function prevOf(r, sec, today) {
  let p;
  if (sec === "month" || sec === "cmonth") { const b = block(+r.s.slice(0, 4), +r.s.slice(5, 7) - 2); p = { s: b.s, end: b.end }; }
  else p = { s: add(r.s, -7), end: add(r.s, -1) };
  if (sec === "cweek" || sec === "cmonth") { const k = add(p.s, diff(r.s, today)); if (k < p.end) { p.end = k; p.part = true; } }   // 19.12 (c5): the whole period before (a Friday, a month's last days) is not «cut»
  return p;
}

// ---------- services (names as stored: old spellings, empty, an old service) ----------
const SVC = ["Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel"], OLD = "Psixoloq", ALLSV = SVC.concat([OLD]);
const svcOf = (n) => (!n ? "Ruqya" : n === "Ruqyə" ? "Ruqya" : n === "Hicamə" ? "Hicama" : n);   // written apart from the app
const STORED = ["Ruqya", "Ruqya", "Ruqyə", null, "Hicama", "Hicamə", "Kombo", "Masaj", "Masaj", "Dr.Günel", OLD];

// ---------- the data ----------
const ID = (n) => "eeeeeeee-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
const A2 = ID(1), A3 = ID(2), SP2 = ID(3), HID = ID(4), AD2 = ID(5), GONE = ID(9);
const RA = ID(20), RB = ID(21), RC = ID(22), RD = ID(23);
const STAFF = [{ id: OWNER, name: "Admin", role: "admin" }, { id: AGENT, name: "Nurlana", role: "agent" }, { id: SPEC, name: "Əli", role: "specialist" },
  { id: A2, name: "Nərmin", role: "agent" }, { id: A3, name: "Asiya", role: "agent" }, { id: SP2, name: "Loğman", role: "specialist" },
  { id: HID, name: "Gizli agent", role: "agent", hide_stats: true }, { id: AD2, name: "Şəms", role: "admin" }]
  .map((x) => Object.assign({ want: null, created_at: "2026-09-01T00:00:00Z", hide_stats: false }, x));
const READERS = [[RA, "Əli"], [RB, "Loğman"], [RC, "Rizvan"], [RD, "Dr. Günel", true]].map(([id, name, ar]) => ({ id, name, archived: !!ar, created_at: "2026-09-01T00:00:00Z", color: "", price: 0, share: 0 }));
const PLACES = ["ofis", "ofis", "onlayn", "unvan", null];
const AUTHORS = [OWNER, AGENT, AGENT, A2, A2, A3, SPEC, SP2, HID, AD2, GONE, null];

function gen(clock, seed0) {
  let seedN = seed0; const rnd = () => { seedN = (seedN * 1103515245 + 12345) % 2147483648; return seedN / 2147483648; };
  const pick = (a) => a[Math.floor(rnd() * a.length)], nowMs = Date.parse(clock), today = bakuDay(clock), nowM = (Math.floor((nowMs + 4 * 36e5) / 6e4)) % 1440;
  // fewer patients than bookings: many come back, often for another service
  const pats = Array.from({ length: 60 }, (_, i) => ({ name: "Pasiyent " + i, phone: "050 2" + String(i).padStart(2, "0") + " 11 " + String(10 + i % 90) }));
  const appts = [];
  const mk = (o) => { appts.push(Object.assign({ id: L.uuid(), price: 0, share: 0, note: "", settled: false, confirmed: false, hold_until: null, booked_at: null }, o)); };
  for (let i = 0; i < 460; i++) {
    const date = add(today, Math.floor(rnd() * 126) - 105);
    let h, m, dur = pick([30, 45, 60, 90, 90, 120, 0]);
    do { h = 8 + Math.floor(rnd() * 14); m = pick([0, 30]); } while (date === today && Math.abs(h * 60 + m + (dur || 90) - nowM) < 25);
    const st = rnd() < 0.15 ? "cancel" : rnd() < 0.06 ? "noshow" : rnd() < 0.07 ? "hold" : "wait";
    const back = rnd() < 0.12 ? 25 + rnd() * 45 : rnd() * 25 - (rnd() < 0.1 ? 3 : 0);
    let cr = Date.parse(date + "T00:00:00Z") - back * 864e5 + Math.floor(rnd() * 1440) * 6e4;
    cr = Math.max(Date.parse(add(today, -135) + "T00:00:00Z"), Math.min(cr, nowMs - 6e4));
    let booked = null;
    if (st === "wait" && rnd() < 0.1) booked = new Date(Math.min(nowMs - 6e4, cr + rnd() * 6 * 864e5)).toISOString();
    const pt = pick(pats), alt = rnd() < 0.3;
    mk({ reader_id: pick([RA, RA, RB, RC, RD]), date, time: String(h).padStart(2, "0") + ":" + (m ? "30" : "00"), duration: dur || null,
      name: alt ? pt.name.toUpperCase() + " " : pt.name, phone: alt ? "+994 " + pt.phone.slice(1) : pt.phone, status: st,
      service: pick(STORED), place: pick(PLACES), follow: (st === "cancel" || st === "noshow") && rnd() < 0.3 ? 3 : Math.floor(rnd() * 3),
      created_by: pick(AUTHORS), created_at: new Date(cr).toISOString(), updated_at: new Date(Math.min(nowMs - 6e4, cr + 864e5)).toISOString(),
      hold_until: st === "hold" ? new Date(nowMs + (rnd() < 0.5 ? 1 : -1) * 864e5).toISOString() : null, booked_at: booked });
  }
  // sure cases: a «Psixoloq» session today (so its chip is there in Bugün / Bu həftə / Bu ay), written today by Nurlana for Əli;
  // a patient whose first visit was a Ruqya long ago and who now comes for Masaj (returning under «Masaj»); a patient new this
  // week with Masaj whose earlier visit was a Hicama — new under «Masaj» only by the other reading
  const P = periods(today), t0 = new Date(Math.max(Date.parse(today + "T00:01:00Z") - 4 * 36e5, nowMs - 10 * 6e4)).toISOString();
  const early = nowM > 11 * 60 + 25 ? "10:00" : "22:00";
  mk({ reader_id: RA, date: today, time: early, duration: 60, name: "Psixo Xəstə", phone: "055 777 00 01", status: "wait", service: OLD, place: "ofis", follow: 0, created_by: AGENT, created_at: t0, updated_at: t0 });
  const x1 = { reader_id: RA, duration: 30, name: "Qayıdan Masaj", phone: "055 777 00 02", status: "wait", place: "onlayn", follow: 0, created_by: A2 };
  mk(Object.assign({}, x1, { date: add(today, -60), time: "09:00", service: "Ruqyə", created_at: add(today, -61) + "T08:00:00Z", updated_at: add(today, -61) + "T08:00:00Z" }));
  mk(Object.assign({}, x1, { date: add(P.cweek.s, -2), time: "09:00", service: "Masaj", created_at: add(today, -9) + "T08:00:00Z", updated_at: add(today, -9) + "T08:00:00Z" }));
  const x2 = { reader_id: RB, duration: 30, name: "Yeni Masaj", phone: "055 777 00 03", status: "wait", place: "ofis", follow: 0, created_by: AGENT };
  mk(Object.assign({}, x2, { date: add(P.cweek.s, -9), time: "09:00", service: "Hicamə", created_at: add(today, -20) + "T08:00:00Z", updated_at: add(today, -20) + "T08:00:00Z" }));
  mk(Object.assign({}, x2, { date: add(P.cweek.s, -3), time: "11:00", service: "Masaj", created_at: add(today, -12) + "T08:00:00Z", updated_at: add(today, -12) + "T08:00:00Z" }));
  // hand corrections (stat_edits) of today, this week, last week, the week before, last month
  const lw = P.week(0), ed = (per, s, k, col, value) => ({ id: L.uuid(), kind: "sales", per, period_start: s, agent_id: k, col, value, updated_by: OWNER, updated_at: clock });
  const edits = [ed("day", today, AGENT, "a", 41), ed("week", P.cweek.s, A3, "b", 9), ed("week", P.cweek.s, AGENT, "a", 66), ed("week", lw.s, AGENT, "a", 77), ed("week", add(lw.s, -7), AGENT, "b", 55),
    ed("month", P.month(0).s, A2, "a", 123), ed("month", P.cmonth.s, A2, "b", 321)];
  const db = L.seed(); Object.assign(db, { readers: READERS, staff: STAFF, appts, stat_edits: edits });
  return db;
}

// ---------- the reference ----------
function oracle(db, clock) {
  const nowMs = Date.parse(clock), today = bakuDay(clock), nowM = (Math.floor((nowMs + 4 * 36e5) / 6e4)) % 1440;
  const S = {}; db.staff.forEach((x) => { S[x.id] = x; });
  const known = (k) => !!(k && S[k]), role = (k) => (known(k) ? S[k].role : ""), hidden = (k) => !!(known(k) && S[k].hide_stats);
  const key = (k) => (known(k) ? k : "-"), name = (k) => (k === "-" ? "Adsız" : S[k].name);
  const pkey = (a) => { const d = String(a.phone || "").replace(/\D/g, ""); return (d.length >= 7 ? "p" + d.slice(-9) : "n") + "|" + String(a.name).toLowerCase().replace(/\s+/g, " ").trim(); };
  const A = db.appts.map((x) => {
    const sold = x.status === "cancel" && x.follow >= 3, gone = x.status === "hold" || x.status === "noshow" || (x.status === "cancel" && !sold);
    const st = +x.time.slice(0, 2) * 60 + +x.time.slice(3, 5), dur = x.duration > 0 ? x.duration : 90;
    const ended = x.date < today || (x.date === today && st + dur <= nowM);
    return { by: x.created_by, k: key(x.created_by), rid: x.reader_id, date: x.date, hold: x.status === "hold", gone, done: !gone && ended,
      created: x.status === "hold" ? "" : bakuDay(x.booked_at || x.created_at), svc: svcOf(x.service), pl: x.place === "onlayn" || x.place === "unvan" ? x.place : "ofis", pk: pkey(x) };
  });
  // the first visit of each patient: over all services (this oracle's rule) and over the chosen ones only (the other reading)
  const firstOf = (F) => { const f = {}; A.forEach((a) => { if (a.done && (!F || F.has(a.svc)) && (!f[a.pk] || a.date < f[a.pk])) f[a.pk] = a.date; }); return f; };
  const firstAll = firstOf(null);
  // r: the period; me: an agent's own view; per: the corrections' kind (null: none); F: a Set of chosen services (null: all)
  function calc(r, me, per, F) {
    const sales = {}, sess = {}, sessR = {}, wr = {}, svS = {}, TS = {}, T = { a: 0, b: 0, d: 0, svc: {}, pl: {}, svcU: {}, plU: {} }, seen = {}, NR = { n: 0, ret: 0 }, NR2 = { n: 0, ret: 0 }, day = { n: 0, u: 0, x: 0 };
    const firstF = F ? firstOf(F) : firstAll;
    const row = (k) => sales[k] || (sales[k] = { a: 0, b: 0, d: 0 });
    db.staff.forEach((x) => { if (x.role === "agent" && !x.hide_stats && (!me || x.id === me)) row(x.id); });
    for (const a of A) {
      if (hidden(a.by) || (me && a.by !== me)) continue;
      if (F && !F.has(a.svc)) continue;
      if (a.date === r.s && r.s === r.end && !a.hold) { if (a.gone) day.x++; else { day.n++; if (a.done) day.u++; } }
      if (a.hold) continue;
      const inB = a.created >= r.s && a.created <= r.end, inD = a.date >= r.s && a.date <= r.end;
      if (inB) { sess[a.k] = (sess[a.k] || 0) + 1; const m = sessR[a.k] || (sessR[a.k] = {}); m[a.rid] = (m[a.rid] || 0) + 1; }
      const inS = inD && a.done, inC = inD && a.gone;
      if (role(a.k) !== "specialist" && (inB || inS || inC)) {
        const x = row(a.k), q = (svS[a.k] || (svS[a.k] = {}))[a.svc] || (svS[a.k][a.svc] = { a: 0, b: 0, d: 0 }), Q = TS[a.svc] || (TS[a.svc] = { a: 0, b: 0, d: 0 });
        if (inB) { x.a++; q.a++; Q.a++; } if (inS) { x.b++; q.b++; Q.b++; } if (inC) { x.d++; T.d++; q.d++; Q.d++; }
      }
      if (inD && !a.gone) {
        const w = wr[a.k] || (wr[a.k] = { svc: {}, pl: {} });
        w.svc[a.svc] = (w.svc[a.svc] || 0) + 1; w.pl[a.pl] = (w.pl[a.pl] || 0) + 1; T.svc[a.svc] = (T.svc[a.svc] || 0) + 1; T.pl[a.pl] = (T.pl[a.pl] || 0) + 1;
        if (a.done) { T.svcU[a.svc] = (T.svcU[a.svc] || 0) + 1; T.plU[a.pl] = (T.plU[a.pl] || 0) + 1; }
      }
      if (inS && !seen[a.pk]) { seen[a.pk] = 1; if (firstAll[a.pk] < r.s) NR.ret++; else NR.n++; if (firstF[a.pk] < r.s) NR2.ret++; else NR2.n++; }
    }
    if (per && !F) for (const e of db.stat_edits) {
      if (e.per !== per || e.period_start !== r.s || !known(e.agent_id) || role(e.agent_id) === "specialist" || hidden(e.agent_id) || (me && e.agent_id !== me)) continue;
      const x = row(e.agent_id); if ((e.col === "a" || e.col === "b") && !r.part) x[e.col] = e.value;
    }
    T.a = 0; T.b = 0; for (const k in sales) { T.a += sales[k].a; T.b += sales[k].b; }
    return { sales, sess, sessR, wr, svS, TS, T, NR, NR2, day, name, role, hidden, F };
  }
  function spec(r, rids, F) {
    const by = {}, T = { a: 0, b: 0, d: 0 };
    for (const a of A) { if (!rids.includes(a.rid) || hidden(a.by) || a.hold || (F && !F.has(a.svc))) continue;
      const inB = a.created >= r.s && a.created <= r.end, inS = a.date >= r.s && a.date <= r.end && a.done, inC = a.gone && a.date >= r.s && a.date <= r.end;
      if (!inB && !inS && !inC) continue; const x = by[a.k] || (by[a.k] = { a: 0, b: 0, d: 0 });
      if (inB) { x.a++; T.a++; } if (inS) { x.b++; T.b++; } if (inC) { x.d++; T.d++; } }
    return { by, T };
  }
  // «Psixoloq» sessions in the period: by session day (not a reserve) / anything of it at all touching the period
  const oldIn = (r) => A.some((a) => a.svc === OLD && !a.hold && a.date >= r.s && a.date <= r.end);
  const oldNear = (r) => A.some((a) => a.svc === OLD && ((a.date >= r.s && a.date <= r.end) || (a.created >= r.s && a.created <= r.end)));
  return { calc, spec, oldIn, oldNear, today, name, role, hidden, S };
}

// ---------- soft checks: every mismatch is collected, the test fails at the end with all of them ----------
let BAD = [];
const BASE = !!process.env.SVC_ORACLE_BASE;
const ck = (cond, msg) => { if (!cond) BAD.push(msg); return !!cond; };

const num = (v) => (v == null || v === "" ? 0 : +String(v).replace(/\s/g, ""));
function compare(w, t, R, opt) {
  const R0 = opt.O, nameKey = (nm) => (nm === "Adsız" ? "-" : Object.keys(R0.S).find((k) => R0.S[k].name === nm)), rid = (nm) => (READERS.find((x) => x.name === nm) || {}).id;
  const F = R.F;
  let n = 0;
  if (ck(!!t.sess, w + "«Kim neçə seans yazıb» table missing")) {
    const hd = t.sess.head[0];
    for (const r of t.sess.body) { const k = nameKey(r[0]), e = R.sess[k] || 0;
      ck(num(r[r.length - 1]) === e, w + "«Kim neçə seans yazıb» " + r[0] + ": app " + r[r.length - 1] + ", rules " + e); n++;
      for (let i = 1; i < r.length - 1; i++) { const x = ((R.sessR[k] || {})[rid(hd[i])]) || 0; ck(num(r[i]) === x, w + "«Kim neçə seans yazıb» " + r[0] + " → " + hd[i] + ": app " + r[i] + ", rules " + x); } }
    for (const k in R.sess) ck(t.sess.body.some((r) => r[0] === R.name(k)), w + R.name(k) + " missing in «Kim neçə seans yazıb»");
    const tot = Object.values(R.sess).reduce((a, b) => a + b, 0), f = t.sess.foot[0] || [];
    ck(num(f[f.length - 1]) === tot, w + "«Kim neçə seans yazıb» Cəmi: app " + f[f.length - 1] + ", rules " + tot);
  }
  if (ck(!!t.big, w + "«Ümumi cədvəl» missing")) {
    const sub = t.big.head[1] || [], col = (lab) => sub.indexOf(lab) + 1, has = (lab) => sub.indexOf(lab) >= 0;
    // a service column: required for every chosen service of SERVICES (all five without a filter); an unchosen one, if shown, is 0
    for (const sv of ALLSV) { const want = F ? F.has(sv) : true;
      if (!has(sv)) ck(!want || sv === OLD && !(R.T.svc[sv] || 0), w + "«Ümumi cədvəl» has no column «" + sv + "» (rules: " + (R.T.svc[sv] || 0) + ")"); }
    for (const r of t.big.body) { const k = nameKey(r[0]);
      if (R.role(k) === "specialist") ck(r[col("Yazdı")] === "·", w + r[0] + ": a specialist's sales numbers are «·»");
      else { const x = R.sales[k] || { a: 0, b: 0, d: 0 };
        ck(num(r[col("Yazdı")]) === x.a && num(r[col("Uğurlu")]) === x.b && num(r[col("Ləğv")]) === x.d, w + "«Ümumi cədvəl» " + r[0] + " Yazdı/Uğurlu/Ləğv: app " + [r[col("Yazdı")], r[col("Uğurlu")], r[col("Ləğv")]] + ", rules " + [x.a, x.b, x.d]); }
      const wv = R.wr[k] || { svc: {}, pl: {} };
      for (const sv of ALLSV) if (has(sv)) ck(num(r[col(sv)]) === (wv.svc[sv] || 0), w + "«Ümumi cədvəl» " + r[0] + " " + sv + ": app " + r[col(sv)] + ", rules " + (wv.svc[sv] || 0));
      for (const [pl, lab] of [["ofis", "Ofis"], ["onlayn", "Onlayn"], ["unvan", "Ünvan"]]) ck(num(r[col(lab)]) === (wv.pl[pl] || 0), w + "«Ümumi cədvəl» " + r[0] + " " + lab + ": app " + r[col(lab)] + ", rules " + (wv.pl[pl] || 0));
      n++; }
    for (const k of Object.keys(R.wr).concat(Object.keys(R.sales).filter((x) => R.sales[x].a + R.sales[x].b + R.sales[x].d > 0))) ck(t.big.body.some((r) => r[0] === R.name(k)), w + R.name(k) + " missing in «Ümumi cədvəl»");
    const f = t.big.foot[0] || [], u = t.big.foot[1] || [], off = opt.xls ? 0 : 5;
    ck(num(f[col("Yazdı")]) === R.T.a && num(f[col("Uğurlu")]) === R.T.b && num(f[col("Ləğv")]) === R.T.d, w + "«Ümumi cədvəl» Cəmi Yazdı/Uğurlu/Ləğv: app " + [f[col("Yazdı")], f[col("Uğurlu")], f[col("Ləğv")]] + ", rules " + [R.T.a, R.T.b, R.T.d]);
    for (const sv of ALLSV) if (has(sv)) { ck(num(f[col(sv)]) === (R.T.svc[sv] || 0), w + "«Ümumi cədvəl» Cəmi " + sv + ": app " + f[col(sv)] + ", rules " + (R.T.svc[sv] || 0)); ck(num(u[col(sv) - off]) === (R.T.svcU[sv] || 0), w + "«Ümumi cədvəl» Uğurlu seans " + sv + ": app " + u[col(sv) - off] + ", rules " + (R.T.svcU[sv] || 0)); }
    for (const [pl, lab] of [["ofis", "Ofis"], ["onlayn", "Onlayn"], ["unvan", "Ünvan"]]) { ck(num(f[col(lab)]) === (R.T.pl[pl] || 0), w + "«Ümumi cədvəl» Cəmi " + lab + ": app " + f[col(lab)] + ", rules " + (R.T.pl[pl] || 0)); ck(num(u[col(lab) - off]) === (R.T.plU[pl] || 0), w + "«Ümumi cədvəl» Uğurlu seans " + lab + ": app " + u[col(lab) - off] + ", rules " + (R.T.plU[pl] || 0)); }
  }
  if (ck(!!t.svc, w + "«Xidmətlər üzrə statistika» missing")) {
    const ab = {}; t.svc.legend.split(", ").forEach((z) => { const m = z.split(" — "); ab[m[0]] = m[1]; });
    const shown = Object.values(ab);
    // the columns: without a filter SERVICES + old ones in use; with one, exactly the chosen (an unused old one may be left out)
    const want = F ? ALLSV.filter((sv) => F.has(sv) && (sv !== OLD || R.TS[sv])) : SVC.concat(R.TS[OLD] ? [OLD] : []);
    const allowed = F ? ALLSV.filter((sv) => F.has(sv)) : want;
    ck(want.every((sv) => shown.includes(sv)) && shown.every((sv) => allowed.includes(sv)), w + "«Xidmətlər» columns: app " + shown.join("/") + ", rules " + want.join("/"));
    const G = { "Yazdı": "a", "Uğurlu": "b", "Ləğv": "d" }, cellOf = (h) => { const i = h.lastIndexOf(" "); return [G[h.slice(0, i)], ab[h.slice(i + 1)]]; };
    for (const r of t.svc.body) { if (r.length < 2) continue; const k = nameKey(r[0]);
      t.svc.head[1].forEach((h, i) => { const [c, sv] = cellOf(h), e = ((R.svS[k] || {})[sv] || { a: 0, b: 0, d: 0 })[c]; if (opt.edited && (c === "a" || c === "b")) return; ck(num(r[i + 1]) === e, w + "«Xidmətlər» " + r[0] + " " + h + ": app " + r[i + 1] + ", rules " + e); }); n++; }
    t.svc.head[1].forEach((h, i) => { const [c, sv] = cellOf(h), e = (R.TS[sv] || { a: 0, b: 0, d: 0 })[c]; ck(num((t.svc.foot[0] || [])[i + 1]) === e, w + "«Xidmətlər» Cəmi " + h + ": app " + (t.svc.foot[0] || [])[i + 1] + ", rules " + e); });
  }
  return n;
}

const readScreen = (p) => p.evaluate(() => {
  const txt = (c) => (c.getAttribute("data-full") || c.getAttribute("data-wa-h") || c.textContent).replace(/\s+/g, " ").trim();
  const tb = (sel) => { const t = document.querySelector(sel + " table"); if (!t) return null; const lg = document.querySelector(sel + " .legend");
    return { head: [...t.querySelectorAll("thead tr")].map((tr) => [...tr.cells].map(txt)), body: [...t.querySelectorAll("tbody tr")].filter((tr) => tr.cells.length > 1).map((tr) => [...tr.cells].map(txt)),
      foot: [...t.querySelectorAll("tfoot tr")].map((tr) => [...tr.cells].map(txt)), legend: lg ? lg.textContent.trim() : "" }; };
  const tiles = (sel) => [...document.querySelectorAll(sel)].map((d) => { const b = d.querySelector("b"), x = d.querySelector(".dlt"), t = x && x.getAttribute("title");
    return { v: b ? b.textContent.trim() : "", prev: t ? t.replace(/^.*:\s*/, "") : null }; });
  const cmp = document.querySelector("#main .cmpnote"), hd = document.querySelector("#main .sthead .label");
  const body = document.body.innerText, hint = (body.match(/Yalnız:[^\n]*/) || [""])[0];
  return { sess: tb('[data-st^="sess-"]'), big: tb('[data-st^="big-"]'), svc: tb('[data-st^="svc-"]'), spag: tb('[data-st^="spag-"]'),
    per: tiles("#main .pertot > div"), nr: tiles("#main .newret > div"), day: document.querySelector("#main .todaysum:not(.pertot):not(.newret)") ? tiles("#main .todaysum:not(.pertot):not(.newret) > div") : null,
    cmp: cmp ? cmp.textContent : "", part: !!document.querySelector("#main .stpart"), label: hd ? hd.textContent : "",
    chips: [...document.querySelectorAll('[data-act="st-svc"]')].map((b) => [b.getAttribute("data-id"), b.getAttribute("aria-pressed")]),
    rowCls: !!document.querySelector(".chips.stsvc[role=group]"), hint, noHand: /əl ilə düzəlişlər nəzərə alınmır/.test(hint),
    edits: [...document.querySelectorAll('#main [data-act="st-edit"]')].filter((b) => !b.disabled && b.getAttribute("aria-disabled") !== "true").length };
});
// «Bugün» keeps the day it was stepped back to (ui.stTOff): › until today
async function toToday(p) { await p.locator('#main .sthead [data-act="st-tday"]').first().waitFor({ timeout: 5000 }).catch(() => {}); for (let i = 0; i < 9; i++) { const f = p.locator('#main .sthead [data-act="st-tday"][data-n="1"]'); if (!(await f.count()) || await f.isDisabled()) return; await f.click(); await p.waitForTimeout(150); } }
async function settle(p) {
  let last = "", same = 0;
  for (let i = 0; i < 60; i++) {
    await p.waitForTimeout(250);
    const s = JSON.stringify(await readScreen(p));
    if (/yüklənir|…<|"v":"…"|"part":true/.test(s)) { same = 0; continue; }
    if (s === last) { if (++same >= 2) return JSON.parse(s); } else same = 0;
    last = s;
  }
  return JSON.parse(last);
}

// choose the services F (array) on the chip row: «Hamısı», then each one
async function choose(p, F) {
  await p.click('[data-act="st-svc"][data-id=""]'); await p.waitForTimeout(120);
  for (const sv of F) { const b = p.locator('[data-act="st-svc"][data-id="' + sv + '"]'); if (await b.count()) { await b.first().click(); await p.waitForTimeout(120); } else BAD.push("no chip for «" + sv + "»"); }
}
// the chip row, the hint and the pencils for the filter F (Set or null) in the period r
function checkRow(w, scr, O, r, F, canEdit) {
  if (BASE) return;
  ck(scr.rowCls, w + "no <div class=\"chips stsvc\" role=\"group\">");
  const ids = scr.chips.map((c) => c[0]);
  ck(ids[0] === "" && ids.slice(1, 6).join(",") === SVC.join(","), w + "chips «Hamısı» + SERVICES in order: " + JSON.stringify(ids));
  if (O.oldIn(r)) ck(ids.includes(OLD), w + "«" + OLD + "» chip missing although the period has its sessions");
  else if (!O.oldNear(r) && !(F && F.has(OLD))) ck(!ids.includes(OLD), w + "«" + OLD + "» chip shown although the period has nothing of it");
  for (const [id, pr] of scr.chips) { const on = id === "" ? !F : !!(F && F.has(id)); ck(pr === String(on), w + "chip «" + (id || "Hamısı") + "» aria-pressed " + pr + ", should be " + on); }
  // 19.12 (polish, c5): the «əl ilə düzəlişlər nəzərə alınmır» part only where hand corrections exist / can be made (not for a specialist);
  // the services are named in chip order
  if (F) { ck(/^Yalnız: /.test(scr.hint) && (!canEdit || scr.noHand), w + "hint «Yalnız: …» (+ «əl ilə düzəlişlər nəzərə alınmır» where corrections apply) missing: «" + scr.hint + "»");
    { const order = SVC.concat([OLD]).filter((x) => F.has(x)), pos = order.map((x) => scr.hint.indexOf(x)); ck(pos.every((p, i) => p >= 0 && (i === 0 || p > pos[i - 1])), w + "hint names the services in chip order: «" + scr.hint + "»"); }
    for (const sv of F) ck(scr.hint.includes(sv), w + "hint does not name «" + sv + "»: «" + scr.hint + "»");
    ck(scr.edits === 0, w + "hand-correction cells (st-edit) still offered while filtered: " + scr.edits); }
  else { ck(!scr.hint, w + "hint shown without a filter: «" + scr.hint + "»"); if (canEdit) ck(scr.edits > 0, w + "hand-correction cells missing without a filter"); }
}
function checkTiles(w, scr, O, r, sec, me, F) {
  const per = sec === "cweek" || sec === "week" ? "week" : "month", R = O.calc(r, me, per, F), pv = prevOf(r, sec, O.today), has = pv.end >= ST_START;
  const Q = has ? O.calc(pv, me, pv.part ? null : per, F) : null;
  if (!ck(scr.per.length === 3, w + "three tiles: " + JSON.stringify(scr.per))) return R;
  [[R.T.a, Q && Q.T.a], [R.T.b, Q && Q.T.b], [R.T.d, Q && Q.T.d]].forEach(([c, q], i) => { const lab = ["Yazdı", "Uğurlu", "Ləğv"][i];
    ck(+scr.per[i].v === c, w + lab + " tile: app " + scr.per[i].v + ", rules " + c);
    ck(q == null ? scr.per[i].prev == null : +scr.per[i].prev === q, w + lab + " ↑↓ vs " + pv.s + "…" + pv.end + ": app " + scr.per[i].prev + ", rules " + q); });
  const nrMsg = (x, y, lab) => { const alt = y && +x[0] === y.n && +x[1] === y.ret ? " (app = the other reading: first visit among the chosen services)" : ""; return lab + ": app " + x + ", rules " + [y.n0, y.r0] + alt; };
  if (ck(scr.nr.length >= 2, w + "Yeni/Qayıdan tiles missing")) {
    ck(+scr.nr[0].v === R.NR.n && +scr.nr[1].v === R.NR.ret, w + nrMsg(scr.nr.map((x) => x.v), { n: R.NR2.n, ret: R.NR2.ret, n0: R.NR.n, r0: R.NR.ret }, "Yeni/Qayıdan"));
    if (Q) ck(+scr.nr[0].prev === Q.NR.n && +scr.nr[1].prev === Q.NR.ret, w + nrMsg(scr.nr.map((x) => x.prev), { n: Q.NR2.n, ret: Q.NR2.ret, n0: Q.NR.n, r0: Q.NR.ret }, "Yeni/Qayıdan ↑↓"));
  }
  return R;
}

async function owner(clock, db, withPdf) {
  const O = oracle(db, clock), P = periods(O.today), w0 = "owner " + clock + " ";
  const s = await L.open(OWNER, { db, clock, timezoneId: "Asia/Baku", viewport: { width: 390, height: 844 } });
  let n = 0;
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
    await L.goSec(p, "cweek"); await settle(p);
    // (SVC_ORACLE_BASE=1: a self-check of the reference on a copy without the feature — only «Hamısı», no chip checks)
    if (!(await p.locator('[data-act="st-svc"]').count()) && !BASE) { BAD.push(w0 + "no service chips [data-act=\"st-svc\"] at all — feature missing"); return 0; }
    const look = async (F, sec, o, tag) => {
      const r = sec === "today" ? P.today(o) : sec === "cweek" ? P.cweek : sec === "cmonth" ? P.cmonth : P[sec](o), w = w0 + "[" + (F ? [...F].join("+") : "Hamısı") + "] " + tag + " " + r.s + "…" + r.end + ": ";
      const scr = await settle(p);
      checkRow(w, scr, O, r, F, true);
      let R;
      if (sec === "today") { R = O.calc(r, null, "day", F);
        const dl = +r.s.slice(8) + " " + ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"][+r.s.slice(5, 7) - 1];
        ck(scr.label.indexOf(dl) >= 0, w + "the header should show «" + dl + "»: «" + scr.label + "»");
        ck(scr.day && +scr.day[0].v === R.day.n && +scr.day[1].v === R.day.u && +scr.day[2].v === R.day.x, w + "Bugün Seans/Uğurlu/Ləğv: app " + JSON.stringify(scr.day && scr.day.map((x) => x.v)) + ", rules " + JSON.stringify(R.day)); }
      else R = checkTiles(w, scr, O, r, sec, null, F);
      n += compare(w, scr, R, { O });
    };
    for (const Fa of BASE ? [[]] : [[], ["Masaj"], ["Hicama", "Kombo"], ["Ruqya", OLD], []]) {
      const F = Fa.length ? new Set(Fa) : null;
      await L.goSec(p, "cweek"); await settle(p);
      // switching a chip asks nothing from the server (Bu həftə is loaded)
      s.ctl.log.length = 0; if (!BASE) await choose(p, Fa); await settle(p);
      const asked = s.ctl.log.filter((l) => /\/rest\/v1\/(appts|rpc\/ruqya_hist)/.test(l));
      ck(!asked.length, w0 + "choosing " + JSON.stringify(Fa) + " asked the server: " + asked.slice(0, 3).join(" | "));
      await look(F, "cweek", 0, "Bu həftə");
      await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await look(F, "week", 0, "Keçən həftə");
      await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await look(F, "week", 1, "Keçən həftə-1");
      await L.goSec(p, "today"); await toToday(p); await look(F, "today", 0, "Bugün");
      await p.click('#main .sthead [data-act="st-tday"][data-n="-1"]'); await look(F, "today", 1, "Bugün-1");
      await L.goSec(p, "cmonth"); await look(F, "cmonth", 0, "Bu ay");
      await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await look(F, "month", 0, "Keçən ay");
      if (Fa.length) ck(String(await p.evaluate(() => localStorage.getItem("ruqya.stsvc"))).includes(Fa[0]), w0 + "localStorage «ruqya.stsvc» does not keep " + JSON.stringify(Fa) + ": " + await p.evaluate(() => localStorage.getItem("ruqya.stsvc")));
    }
    // Qeydiyyat (if shown): no service row
    const reg = p.locator('#top [data-act="st-sec"][data-id="reg"]');
    if (await reg.count() && !BASE) { await choose(p, ["Masaj"]); await reg.click(); await p.waitForTimeout(600); ck(!(await p.locator('[data-act="st-svc"]').count()), w0 + "Qeydiyyat shows the service row"); await choose(p, []).catch(() => {}); }

    // Excel (and on one clock the PDF) with «Masaj, Hicama» chosen: exactly the unfiltered rules, corrections included
    // (the Excel file's «Keçən həftə» is the past week last shown on the screen — as before F2: back to last week first)
    await L.goSec(p, "week"); await settle(p); if (!BASE) await choose(p, ["Masaj", "Hicama"]); await settle(p);
    if (withPdf) await p.evaluate(() => { window.__drawn = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (tx) { if (this.canvas.width === 1240 && this.canvas.height === 1754 && !this.__deco) { const L0 = window.__drawn[window.__drawn.length - 1]; if (this.__cont && L0) L0[1] += " " + tx; else window.__drawn.push([this.canvas, String(tx)]); } return f.apply(this, arguments); }; });
    await p.click('[data-act="xls"]'); await p.locator('#sheet a.primary[download$=".xlsx"]').waitFor({ timeout: 30000 });
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click('#sheet a.primary[download$=".xlsx"]')]);
    const X = unzip(require("fs").readFileSync(await dl.path()));
    const names = [...X["xl/workbook.xml"].matchAll(/<sheet name="([^"]*)"/g)].map((m) => unx(m[1]));
    const sheet = (nm) => { const xml = X["xl/worksheets/sheet" + (names.indexOf(nm) + 1) + ".xml"] || "", rows = [], cells = [];
      for (const rm of xml.matchAll(/<row r="(\d+)"[^>]*>(.*?)<\/row>/g)) { const ri = +rm[1] - 1, row = rows[ri] = [];
        for (const c of rm[2].matchAll(/<c r="([A-Z]+)\d+"(?: t="inlineStr")? s="(\d+)"(?:\/>|>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([^<]*)<\/t><\/is>)<\/c>)/g)) {
          const ci = [...c[1]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, v = c[3] != null ? c[3] : c[4] != null ? unx(c[4]) : null;
          row[ci] = { v, s: +c[2] }; if (v != null) cells.push(v); } }
      const blocks = []; let b = null, t = null;
      for (let i = 0; i < rows.length; i++) { const r = rows[i] || [], c0 = r[0];
        if (c0 && c0.s === 7) { b = { title: c0.v, tables: {} }; blocks.push(b); t = null; continue; }
        if (c0 && c0.s === 12) { t = b.tables[c0.v] = { rows: [], note: "" }; continue; }
        if (!r.some((c) => c && c.v != null)) { t = null; continue; }
        if (t) { if (c0 && c0.s === 11) t.note = c0.v; else t.rows.push(r); } }
      return { blocks, cells };
    };
    const shape = (tb, two) => { const v = (r) => Array.from(r, (c) => (c && c.v != null ? String(c.v) : "")); const R = tb.rows;
      const hs = two ? 2 : 1, body = R.filter((r, i) => i >= hs && r[0] && r[0].s === 3), foot = R.filter((r, i) => i >= hs && r[0] && r[0].s === 5);
      return { head: two ? [v(R[0]), v(R[1]).slice(1)] : [v(R[0])], body: body.map(v), foot: foot.map(v), legend: tb.note }; };
    const xt = (bl) => ({ sess: shape(bl.tables["Kim neçə seans yazıb"]), big: shape(bl.tables["Ümumi cədvəl"], true), svc: shape(bl.tables["Xidmətlər üzrə statistika"], true) });
    ck(names.slice(0, 5).join(",") === "Bugün,Bu həftə,Keçən həftə,Bu ay,Keçən ay", w0 + "Excel sheets: " + names);
    const B = sheet("Bugün");
    B.blocks.forEach((bl, o) => { const r = P.today(o), R = O.calc(r, null, "day", null), w = w0 + "Excel (filter on screen) Bugün-" + o + " " + r.s + ": ", g = shape(bl.tables["Günün xülasəsi"]).body[0];
      ck(g && +g[1] === R.day.n && +g[2] === R.day.u && +g[3] === R.day.x, w + "Günün xülasəsi: app " + g + ", rules " + JSON.stringify(R.day));
      n += compare(w, xt(bl), R, { O, xls: true }); });
    for (const [nm, sec] of [["Bu həftə", "cweek"], ["Keçən həftə", "week"], ["Bu ay", "cmonth"], ["Keçən ay", "month"]]) {
      const r = sec === "cweek" ? P.cweek : sec === "cmonth" ? P.cmonth : P[sec](0), per = sec === "cweek" || sec === "week" ? "week" : "month", w = w0 + "Excel (filter on screen) " + nm + " " + r.s + "…" + r.end + ": ";
      const bl = sheet(nm).blocks[0], R = O.calc(r, null, per, null), pv = prevOf(r, sec, O.today), Q = pv.end >= ST_START ? O.calc(pv, null, pv.part ? null : per, null) : null;
      const sm = shape(bl.tables["Dövrün xülasəsi"]).body, get = (lab) => sm.find((x) => x[0] === lab) || [];
      for (const [lab, c, q] of [["Yazdı", R.T.a, Q && Q.T.a], ["Uğurlu", R.T.b, Q && Q.T.b], ["Ləğv", R.T.d, Q && Q.T.d], ["Yeni pasiyent", R.NR.n, Q && Q.NR.n], ["Qayıdan", R.NR.ret, Q && Q.NR.ret]])
        ck(get(lab)[1] === String(c) && get(lab)[2] === (q == null ? "—" : String(q)), w + "Dövrün xülasəsi «" + lab + "»: app " + get(lab).slice(1) + ", rules " + [c, q]);
      n += compare(w, xt(bl), R, { O, xls: true });
    }
    if (withPdf) {
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300); await p.evaluate(() => { window.__drawn = []; });
      await p.click('[data-act="pdf"]'); await p.locator('#sheet a.primary[download$=".pdf"]').waitFor({ timeout: 60000 });
      const drawn = await p.evaluate(() => window.__drawn.map((d) => d[1])), cells = names.flatMap((nm) => sheet(nm).cells);
      let k = 0, bad = 0; for (const c of cells) { let d = drawn[k++]; while (/^Keçən dövr: /.test(c) && d && d !== c && c.startsWith(d + " ")) d += " " + drawn[k++];   /* 02.01.2027: a long note goes on in a second line */
        if (!(d === c || (d && d.endsWith("…") && c.startsWith(d.slice(0, -1))))) { if (bad++ < 3) BAD.push(w0 + "PDF (filter on screen) draws «" + d + "» where the unfiltered Excel has «" + c + "» (#" + k + ")"); } }
      ck(k === drawn.length, w0 + "the PDF has more than the Excel file: " + drawn.length + " vs " + k);
      await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(300);
    }
    if (BASE) return n;
    // restart: the filter is still there (and an unknown name in the store is dropped)
    await p.evaluate(() => { const v = localStorage.getItem("ruqya.stsvc") || ""; let x; try { x = JSON.parse(v); } catch (e) { x = null; } localStorage.setItem("ruqya.stsvc", Array.isArray(x) ? JSON.stringify(x.concat(["Yoxdur"])) : v + ",Yoxdur"); });
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300); await L.goSec(p, "cweek");
    { const F = new Set(["Masaj", "Hicama"]), r = P.cweek, w = w0 + "[after restart, Masaj+Hicama kept] Bu həftə: ", scr = await settle(p);
      checkRow(w, scr, O, r, F, true); n += compare(w, scr, checkTiles(w, scr, O, r, "cweek", null, F), { O }); }
    ck(!s.errors.length, w0 + "page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  return n;
}

// the agent's own view and the specialist's «Sizə kim neçə seans yazıb», filtered
async function others(clock, db) {
  const O = oracle(db, clock), P = periods(O.today);
  let n = 0;
  for (const who of [AGENT, SPEC]) {
    const s = await L.open(who, { db: JSON.parse(JSON.stringify(db)), clock, viewport: { width: 390, height: 844 } }), w0 = (who === AGENT ? "agent " : "specialist ") + clock + " ";
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300); await L.goSec(p, "cweek"); await settle(p);
      if (BASE) continue;
      if (!(await p.locator('[data-act="st-svc"]').count())) { BAD.push(w0 + "no service chips"); continue; }
      for (const Fa of [["Masaj"], ["Ruqya", "Kombo"]]) {
        const F = new Set(Fa); await L.goSec(p, "cweek"); await settle(p); await choose(p, Fa);
        for (const [sec, o] of [["today", 0], ["cweek", 0], ["week", 0], ["cmonth", 0], ["month", 0]]) {
          await L.goSec(p, sec); if (sec === "today") await toToday(p); const scr = await settle(p), r = sec === "today" ? P.today(0) : sec === "cweek" ? P.cweek : sec === "cmonth" ? P.cmonth : P[sec](o), w = w0 + "[" + Fa.join("+") + "] " + sec + " " + r.s + "…" + r.end + ": ";
          checkRow(w, scr, O, r, F, false);
          if (who === SPEC) {
            const R = O.spec(r, [RA], F);
            if (!ck(!!scr.spag, w + "«Sizə kim neçə seans yazıb» missing")) continue;
            for (const row of scr.spag.body) { const k = row[0] === "Adsız" ? "-" : Object.keys(O.S).find((z) => O.S[z].name === row[0]), x = R.by[k] || { a: 0, b: 0, d: 0 };
              ck(+row[1] === x.a && +row[2] === x.b && +row[3] === x.d, w + "«Sizə kim neçə seans yazıb» " + row[0] + ": app " + row.slice(1) + ", rules " + [x.a, x.b, x.d]); n++; }
            ck(scr.spag.body.length === Object.keys(R.by).length || (!Object.keys(R.by).length && scr.spag.body.length <= 1), w + "a row for everyone who wrote for him: app " + scr.spag.body.map((x) => x[0]) + ", rules " + Object.keys(R.by).map(O.name));
            const f = scr.spag.foot[0] || []; ck(+f[1] === R.T.a && +f[2] === R.T.b && +f[3] === R.T.d, w + "«Sizə…» Cəmi: app " + f.slice(1) + ", rules " + [R.T.a, R.T.b, R.T.d]);
            continue;
          }
          const R = sec === "today" ? O.calc(r, AGENT, "day", F) : checkTiles(w, scr, O, r, sec, AGENT, F);
          if (sec === "today") ck(scr.day && +scr.day[0].v === R.day.n && +scr.day[1].v === R.day.u && +scr.day[2].v === R.day.x, w + "his Seans/Uğurlu/Ləğv: app " + JSON.stringify(scr.day && scr.day.map((x) => x.v)) + ", rules " + JSON.stringify(R.day));
          n += compare(w, scr, R, { O });
        }
      }
      ck(!s.errors.length, w0 + "page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  return n;
}

module.exports = async () => {
  BAD = []; let n = 0;
  // Saturday 19.12.2026 00:30 Baku; Friday 01.01.2027 23:30 Baku (the January month's first day, the week's last half hour)
  for (const [clock, sd, pdf] of [["2026-12-18T20:30:00Z", 1, true], ["2027-01-01T19:30:00Z", 2, false]]) {
    const db = gen(clock, 20261219 + sd);
    n += await owner(clock, JSON.parse(JSON.stringify(db)), pdf);
    n += await others(clock, db);
  }
  if (BAD.length) throw new Error("FAIL: " + BAD.length + " mismatches:\n  " + BAD.slice(0, 80).join("\n  "));
  check(BASE || n > 500, "rows compared: " + n);
};
