// 18.12 (round 4, statistics / Excel / PDF): the second independent check of the owner's statistics rules (CLAUDE.md) —
// the screen, the Excel cells and the PDF against a calculation written apart from the app, on data the first oracle
// (99-1123-stats-oracle) does not have: reserves (hold — never counted), converted reserves (Yazdı by booked_at),
// bookings moved to another day long after they were written (Yazdı stays by created_at), «Satış edildi» rows (Uğurlu and a
// visit), «Gəlmədi ✅✅✅» (stays a cancellation), sessions with no length (90 min), a hidden agent, a removed author,
// hand corrections (stat_edits) of a day / week / month and their effect on «↑↓ keçən dövr» (the current period is compared
// with the same number of days, without the whole-period corrections), new and returning patients (visits older than the
// loaded weeks come from the grouped history; phones written as 050… and +994 50…), the comparison tiles, ‹ › into older
// weeks and months (loaded on demand — the numbers must not change once more is loaded), the agent's and the specialist's
// own views, and the Excel file (Bugün and its 7 days back, Bu həftə, Keçən həftə, Bu ay, Keçən ay) cell by cell.
// Clocks (owner's request 18.12): 18.12.2026 01:30 Baku (UTC is still 17.12 — Thursday — in Baku a new week began),
// 31.12.2026 23:30, 01.01.2027 00:30 (the January month starts that Friday), 07.01.2027 12:00, and 07.05.2027 00:30
// (a month whose first Friday is the 7th); one on a phone set to Los Angeles.
const zlib = require("zlib");
const L = require("../lib");
const { check, OWNER, AGENT, SPEC } = L;

function unzip(buf) { const files = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) { const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + nlen).toString("utf8"), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize);
    files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize; }
  return files; }
const unx = (t) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

// ---------- calendar of the rules (owner): week Friday–Thursday, month = the calendar month (31.12) ----------
const ST_START = "2026-11-01", FIRSTM = 2026 * 12 + 10;
const ymd = (d) => d.toISOString().slice(0, 10);
const add = (d, n) => ymd(new Date(Date.parse(d + "T00:00:00Z") + n * 864e5));
const diff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const fri = (d) => add(d, -((dow(d) - 6 + 7) % 7));   // 19.12: the week starts on SATURDAY (owner)
const bakuDay = (iso) => ymd(new Date(Date.parse(iso) + 4 * 36e5));
const firstDay = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); // 31.12.2026 (owner): a statistics month is the calendar month (until then from its first Friday)
const block = (y, m) => { if (m < 0) { y--; m += 12; } if (m > 11) { y++; m -= 12; } const s = firstDay(y, m), n = firstDay(m === 11 ? y + 1 : y, (m + 1) % 12); return { y, m, s, end: add(n, -1) }; };
const blockOf = (d) => { const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1; let b = block(y, m); if (b.s > d) b = block(y, m - 1); return b; };
function periods(today) {
  const cm = blockOf(today), cw = fri(today);
  const P = { today: (o) => ({ s: add(today, -o), end: add(today, -o) }),
    cweek: { s: cw < ST_START ? ST_START : cw, end: add(cw, 6) },
    week: (o) => { let s = add(cw, -7 - 7 * o); if (s < ST_START) s = ST_START; return { s, end: add(s, 6) }; },
    cmonth: cm,
    month: (o) => { let b = block(cm.y, cm.m - 1); for (let i = 0; i < o; i++) { const pb = block(b.y, b.m - 1); if (pb.y * 12 + pb.m < FIRSTM) break; b = pb; } return b; } };
  return P;
}
// the period before (↑↓): a running one is cut to the same number of its days («eyni sayda gün»)
function prevOf(r, sec, today) {
  let p;
  if (sec === "month" || sec === "cmonth") { const b = block(+r.s.slice(0, 4), +r.s.slice(5, 7) - 2); p = { s: b.s, end: b.end }; }
  else p = { s: add(r.s, -7), end: add(r.s, -1) };
  if (sec === "cweek" || sec === "cmonth") { const k = add(p.s, diff(r.s, today)); if (k < p.end) { p.end = k; p.part = true; } }   // 19.12 (c5): the whole period before (a Friday, a month's last days) is not «cut»
  return p;
}

// ---------- the data ----------
const ID = (n) => "eeeeeeee-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
const A2 = ID(1), A3 = ID(2), SP2 = ID(3), HID = ID(4), AD2 = ID(5), GONE = ID(9);
const RA = ID(20), RB = ID(21), RC = ID(22), RD = ID(23);
const STAFF = [{ id: OWNER, name: "Admin", role: "admin" }, { id: AGENT, name: "Nurlana", role: "agent" }, { id: SPEC, name: "Əli", role: "specialist" },
  { id: A2, name: "Nərmin", role: "agent" }, { id: A3, name: "Asiya", role: "agent" }, { id: SP2, name: "Loğman", role: "specialist" },
  { id: HID, name: "Gizli agent", role: "agent", hide_stats: true }, { id: AD2, name: "Şəms", role: "admin" }]
  .map((x) => Object.assign({ want: null, created_at: "2026-09-01T00:00:00Z", hide_stats: false }, x));
const READERS = [[RA, "Əli"], [RB, "Loğman"], [RC, "Rizvan"], [RD, "Dr. Günel", true]].map(([id, name, ar]) => ({ id, name, archived: !!ar, created_at: "2026-09-01T00:00:00Z", color: "", price: 0, share: 0 }));
const SVCS = ["Ruqya", "Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel"], PLACES = ["ofis", "ofis", "onlayn", "unvan", null];
const AUTHORS = [OWNER, AGENT, AGENT, A2, A2, A3, SPEC, SP2, HID, AD2, GONE, null];

function gen(clock, seed0) {
  let seedN = seed0; const rnd = () => { seedN = (seedN * 1103515245 + 12345) % 2147483648; return seedN / 2147483648; };
  const pick = (a) => a[Math.floor(rnd() * a.length)], nowMs = Date.parse(clock), today = bakuDay(clock), nowM = (Math.floor((nowMs + 4 * 36e5) / 6e4)) % 1440;
  const pats = Array.from({ length: 70 }, (_, i) => ({ name: "Pasiyent " + i, phone: "050 2" + String(i).padStart(2, "0") + " 11 " + String(10 + i % 90) }));
  const appts = [];
  for (let i = 0; i < 430; i++) {
    const date = add(today, Math.floor(rnd() * 126) - 105);
    let h, m, dur = pick([30, 45, 60, 90, 90, 120, 0]);
    // no session ends during the test run (the page clock keeps going): 25 minutes around the clock are kept free
    do { h = 8 + Math.floor(rnd() * 14); m = pick([0, 30]); } while (date === today && Math.abs(h * 60 + m + (dur || 90) - nowM) < 25);
    const st = rnd() < 0.15 ? "cancel" : rnd() < 0.06 ? "noshow" : rnd() < 0.07 ? "hold" : "wait";
    // written up to 25 days before the session (one in eight: moved there up to 70 days after it was written), at any hour of the day
    const back = rnd() < 0.12 ? 25 + rnd() * 45 : rnd() * 25 - (rnd() < 0.1 ? 3 : 0);
    let cr = Date.parse(date + "T00:00:00Z") - back * 864e5 + Math.floor(rnd() * 1440) * 6e4;
    cr = Math.max(Date.parse(add(today, -135) + "T00:00:00Z"), Math.min(cr, nowMs - 6e4));
    let booked = null;
    if (st === "wait" && rnd() < 0.1) booked = new Date(Math.max(cr, Math.min(nowMs - 6e4, cr + rnd() * 6 * 864e5, Date.parse(date + "T08:00:00Z")))).toISOString();   // a reserve that became a booking (31.12: not after its own day — it never happens, and such a one is not loaded for a month before)
    const pt = pick(pats), alt = rnd() < 0.3;
    appts.push({ id: L.uuid(), reader_id: pick([RA, RA, RB, RC, RD]), date, time: String(h).padStart(2, "0") + ":" + (m ? "30" : "00"), duration: dur || null,
      name: alt ? pt.name.toUpperCase() + " " : pt.name, phone: alt ? "+994 " + pt.phone.slice(1) : pt.phone, price: 0, share: 0, status: st, note: "", settled: false,
      service: pick(SVCS), confirmed: false, place: pick(PLACES), follow: (st === "cancel" || st === "noshow") && rnd() < 0.3 ? 3 : Math.floor(rnd() * 3),
      created_by: pick(AUTHORS), created_at: new Date(cr).toISOString(), updated_at: new Date(Math.min(nowMs - 6e4, cr + 864e5)).toISOString(),
      hold_until: st === "hold" ? new Date(nowMs + (rnd() < 0.5 ? 1 : -1) * 864e5).toISOString() : null, booked_at: booked });
  }
  // a few sure cases at the edges of the day: written at 00:10 Baku (UTC: the day before), a reserve converted today
  appts.push(Object.assign({}, appts[0], { id: L.uuid(), date: today, time: "08:00", duration: 30, status: "wait", created_by: AGENT, created_at: new Date(Date.parse(today + "T00:10:00Z") - 4 * 36e5).toISOString(), booked_at: null }));
  appts.push(Object.assign({}, appts[1], { id: L.uuid(), date: add(today, 3), status: "wait", created_by: A2, created_at: new Date(nowMs - 20 * 864e5).toISOString(), booked_at: new Date(Math.max(Date.parse(today + "T00:00:00Z") - 4 * 36e5 + 6e4, nowMs - 3 * 6e4)).toISOString() }));
  // hand corrections (stat_edits): today, this week, last week, the week before it, last month; a hidden agent's and a specialist's are ignored
  const P = periods(today), lw = P.week(0), ed = (per, s, k, col, value) => ({ id: L.uuid(), kind: "sales", per, period_start: s, agent_id: k, col, value, updated_by: OWNER, updated_at: clock });
  const edits = [ed("day", today, AGENT, "a", 41), ed("week", P.cweek.s, A3, "b", 9), ed("week", lw.s, AGENT, "a", 77), ed("week", add(lw.s, -7), AGENT, "b", 55),
    ed("month", P.month(0).s, A2, "a", 123), ed("week", lw.s, HID, "a", 999), ed("week", lw.s, SPEC, "a", 888), ed("week", lw.s, A3, "w", 12)];
  const db = L.seed(); Object.assign(db, { readers: READERS, staff: STAFF, appts, stat_edits: edits });
  return db;
}

// ---------- the reference: the owner's rules, apart from the app ----------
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
      created: x.status === "hold" ? "" : bakuDay(x.booked_at || x.created_at), svc: x.service || "Ruqya", pl: x.place === "onlayn" || x.place === "unvan" ? x.place : "ofis", pk: pkey(x) };
  });
  const first = {}; A.forEach((a) => { if (a.done && (!first[a.pk] || a.date < first[a.pk])) first[a.pk] = a.date; });
  // one period; me = an agent's own view; per = the corrections' period kind (null: none apply)
  function calc(r, me, per) {
    const sales = {}, sess = {}, sessR = {}, wr = {}, svS = {}, TS = {}, T = { a: 0, b: 0, d: 0, svc: {}, pl: {}, svcU: {}, plU: {} }, seen = {}, NR = { n: 0, ret: 0 }, day = { n: 0, u: 0, x: 0 };
    const row = (k) => sales[k] || (sales[k] = { a: 0, b: 0, d: 0 });
    db.staff.forEach((x) => { if (x.role === "agent" && !x.hide_stats && (!me || x.id === me)) row(x.id); });
    for (const a of A) {
      if (hidden(a.by) || (me && a.by !== me)) continue;
      if (a.date === r.s && r.s === r.end && !a.hold) { if (a.gone) day.x++; else { day.n++; if (a.done) day.u++; } }
      if (a.hold) continue;   // a reserve counts nowhere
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
      if (inS && !seen[a.pk]) { seen[a.pk] = 1; if (first[a.pk] < r.s) NR.ret++; else NR.n++; }
    }
    // hand corrections of Yazdı / Uğurlu replace the number of the whole period (not in a cut comparison)
    if (per) for (const e of db.stat_edits) {
      if (e.per !== per || e.period_start !== r.s || !known(e.agent_id) || role(e.agent_id) === "specialist" || hidden(e.agent_id) || (me && e.agent_id !== me)) continue;
      const x = row(e.agent_id); if ((e.col === "a" || e.col === "b") && !r.part) x[e.col] = e.value;
    }
    T.a = 0; T.b = 0; for (const k in sales) { T.a += sales[k].a; T.b += sales[k].b; }
    return { sales, sess, sessR, wr, svS, TS, T, NR, day, name, role, hidden };
  }
  function spec(r, rids) {
    const by = {}, T = { a: 0, b: 0, d: 0 };
    for (const a of A) { if (!rids.includes(a.rid) || hidden(a.by) || a.hold) continue;
      const inB = a.created >= r.s && a.created <= r.end, inS = a.date >= r.s && a.date <= r.end && a.done, inC = a.gone && a.date >= r.s && a.date <= r.end;
      if (!inB && !inS && !inC) continue; const x = by[a.k] || (by[a.k] = { a: 0, b: 0, d: 0 });
      if (inB) { x.a++; T.a++; } if (inS) { x.b++; T.b++; } if (inC) { x.d++; T.d++; } }
    return { by, T };
  }
  return { calc, spec, today, name, role, hidden, S };
}

// ---------- comparing one period's tables (the screen or an Excel sheet, read into the same shape) ----------
const num = (v) => (v == null || v === "" ? 0 : +String(v).replace(/\s/g, ""));
function compare(w, t, R, opt) {
  const nameKey = (nm) => (nm === "Adsız" ? "-" : Object.keys(R0.S).find((k) => R0.S[k].name === nm));
  const R0 = opt.O, rid = (nm) => (READERS.find((x) => x.name === nm) || {}).id;
  let n = 0;
  // «Kim neçə seans yazıb»
  if (t.sess) {
    const hd = t.sess.head[0];
    for (const r of t.sess.body) { const k = nameKey(r[0]), e = R.sess[k] || 0;
      check(num(r[r.length - 1]) === e, w + "«Kim neçə seans yazıb» " + r[0] + ": app " + r[r.length - 1] + ", rules " + e); n++;
      for (let i = 1; i < r.length - 1; i++) { const x = ((R.sessR[k] || {})[rid(hd[i])]) || 0; check(num(r[i]) === x, w + r[0] + " → " + hd[i] + ": app " + r[i] + ", rules " + x); } }
    for (const k in R.sess) check(t.sess.body.some((r) => r[0] === R.name(k)), w + R.name(k) + " missing in «Kim neçə seans yazıb»");
    const tot = Object.values(R.sess).reduce((a, b) => a + b, 0), f = t.sess.foot[0];
    check(num(f[f.length - 1]) === tot, w + "«Kim neçə seans yazıb» Cəmi: app " + f[f.length - 1] + ", rules " + tot);
  }
  // «Ümumi cədvəl»
  if (t.big) {
    const sub = t.big.head[1], col = (lab) => sub.indexOf(lab) + 1;
    for (const r of t.big.body) { const k = nameKey(r[0]);
      if (R.role(k) === "specialist") check(r[col("Yazdı")] === "·", w + r[0] + ": a specialist's sales numbers are «·»");
      else { const x = R.sales[k] || { a: 0, b: 0, d: 0 };
        check(num(r[col("Yazdı")]) === x.a && num(r[col("Uğurlu")]) === x.b && num(r[col("Ləğv")]) === x.d, w + r[0] + " Yazdı/Uğurlu/Ləğv: app " + [r[col("Yazdı")], r[col("Uğurlu")], r[col("Ləğv")]] + ", rules " + [x.a, x.b, x.d]); }
      const wv = R.wr[k] || { svc: {}, pl: {} };
      for (const sv of ["Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel"]) check(num(r[col(sv)]) === (wv.svc[sv] || 0), w + r[0] + " " + sv + ": app " + r[col(sv)] + ", rules " + (wv.svc[sv] || 0));
      for (const [pl, lab] of [["ofis", "Ofis"], ["onlayn", "Onlayn"], ["unvan", "Ünvan"]]) check(num(r[col(lab)]) === (wv.pl[pl] || 0), w + r[0] + " " + lab + ": app " + r[col(lab)] + ", rules " + (wv.pl[pl] || 0));
      n++; }
    for (const k of Object.keys(R.wr).concat(Object.keys(R.sales).filter((x) => R.sales[x].a + R.sales[x].b + R.sales[x].d > 0))) check(t.big.body.some((r) => r[0] === R.name(k)), w + R.name(k) + " missing in «Ümumi cədvəl»");
    const f = t.big.foot[0], u = t.big.foot[1], off = opt.xls ? 0 : 5;
    check(num(f[col("Yazdı")]) === R.T.a && num(f[col("Uğurlu")]) === R.T.b && num(f[col("Ləğv")]) === R.T.d, w + "Cəmi Yazdı/Uğurlu/Ləğv: app " + [f[col("Yazdı")], f[col("Uğurlu")], f[col("Ləğv")]] + ", rules " + [R.T.a, R.T.b, R.T.d]);
    for (const sv of ["Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel"]) { check(num(f[col(sv)]) === (R.T.svc[sv] || 0), w + "Cəmi " + sv); check(num(u[col(sv) - off]) === (R.T.svcU[sv] || 0), w + "Uğurlu seans " + sv + ": app " + u[col(sv) - off] + ", rules " + (R.T.svcU[sv] || 0)); }
    for (const [pl, lab] of [["ofis", "Ofis"], ["onlayn", "Onlayn"], ["unvan", "Ünvan"]]) { check(num(f[col(lab)]) === (R.T.pl[pl] || 0), w + "Cəmi " + lab); check(num(u[col(lab) - off]) === (R.T.plU[pl] || 0), w + "Uğurlu seans " + lab); }
  }
  // «Xidmətlər üzrə statistika» (letters from its legend)
  if (t.svc) {
    const ab = {}; t.svc.legend.split(", ").forEach((z) => { const m = z.split(" — "); ab[m[0]] = m[1]; });
    const G = { "Yazdı": "a", "Uğurlu": "b", "Ləğv": "d" }, cellOf = (h) => { const i = h.lastIndexOf(" "); return [G[h.slice(0, i)], ab[h.slice(i + 1)]]; };
    for (const r of t.svc.body) { const k = nameKey(r[0]);
      t.svc.head[1].forEach((h, i) => { const [c, sv] = cellOf(h), e = ((R.svS[k] || {})[sv] || { a: 0, b: 0, d: 0 })[c]; if (opt.edited && (c === "a" || c === "b")) return; check(num(r[i + 1]) === e, w + "Xidmətlər " + r[0] + " " + h + ": app " + r[i + 1] + ", rules " + e); }); n++; }
    t.svc.head[1].forEach((h, i) => { const [c, sv] = cellOf(h), e = (R.TS[sv] || { a: 0, b: 0, d: 0 })[c]; check(num(t.svc.foot[0][i + 1]) === e, w + "Xidmətlər Cəmi " + h + ": app " + t.svc.foot[0][i + 1] + ", rules " + e); });
  }
  return n;
}

// the screen's tables of the shown period
const readScreen = (p) => p.evaluate(() => {
  const txt = (c) => (c.getAttribute("data-full") || c.getAttribute("data-wa-h") || c.textContent).replace(/\s+/g, " ").trim();
  const tb = (sel) => { const t = document.querySelector(sel + " table"); if (!t) return null; const lg = document.querySelector(sel + " .legend");
    return { head: [...t.querySelectorAll("thead tr")].map((tr) => [...tr.cells].map(txt)), body: [...t.querySelectorAll("tbody tr")].filter((tr) => tr.cells.length > 1).map((tr) => [...tr.cells].map(txt)),
      foot: [...t.querySelectorAll("tfoot tr")].map((tr) => [...tr.cells].map(txt)), legend: lg ? lg.textContent.trim() : "" }; };
  const tiles = (sel) => [...document.querySelectorAll(sel)].map((d) => { const b = d.querySelector("b"), x = d.querySelector(".dlt"), t = x && x.getAttribute("title");
    return { v: b ? b.textContent.trim() : "", prev: t ? t.replace(/^.*:\s*/, "") : null }; });
  const cmp = document.querySelector("#main .cmpnote"), hd = document.querySelector("#main .sthead .label");
  return { sess: tb('[data-st^="sess-"]'), big: tb('[data-st^="big-"]'), svc: tb('[data-st^="svc-"]'), spag: tb('[data-st^="spag-"]'),
    per: tiles("#main .pertot > div"), nr: tiles("#main .newret > div"), day: document.querySelector("#main .todaysum:not(.pertot):not(.newret)") ? tiles("#main .todaysum:not(.pertot):not(.newret) > div") : null,
    cmp: cmp ? cmp.textContent : "", part: !!document.querySelector("#main .stpart"), label: hd ? hd.textContent : "", main: document.getElementById("main").innerText.slice(0, 300) };
});
// wait until the older weeks / the history are loaded and the page stands still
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
async function click(p, sel) { await p.click(sel); }

function checkTiles(w, scr, O, r, sec, me) {
  const R = O.calc(r, me, sec === "cweek" || sec === "week" ? "week" : "month"), pv = prevOf(r, sec, O.today), has = pv.end >= ST_START;
  const Q = has ? O.calc(pv, me, pv.part ? null : sec === "cweek" || sec === "week" ? "week" : "month") : null;
  check(scr.per.length === 3, w + "three tiles: " + JSON.stringify(scr.per));
  const exp = [[R.T.a, Q && Q.T.a], [R.T.b, Q && Q.T.b], [R.T.d, Q && Q.T.d]];
  exp.forEach(([c, q], i) => { check(+scr.per[i].v === c, w + ["Yazdı", "Uğurlu", "Ləğv"][i] + " tile: app " + scr.per[i].v + ", rules " + c);
    check(q == null ? scr.per[i].prev == null : +scr.per[i].prev === q, w + ["Yazdı", "Uğurlu", "Ləğv"][i] + " compared with " + JSON.stringify(pv) + ": app " + scr.per[i].prev + ", rules " + q); });
  check(!pv.part === !/eyni sayda gün/.test(scr.cmp) || !has, w + "«eyni sayda gün» only for a running period: " + scr.cmp);
  check(+scr.nr[0].v === R.NR.n && +scr.nr[1].v === R.NR.ret, w + "new / returning: app " + scr.nr.map((x) => x.v) + ", rules " + [R.NR.n, R.NR.ret]);
  if (Q) check(+scr.nr[0].prev === Q.NR.n && +scr.nr[1].prev === Q.NR.ret, w + "new / returning of the period before: app " + scr.nr.map((x) => x.prev) + ", rules " + [Q.NR.n, Q.NR.ret]);
  return R;
}

async function owner(clock, db, tz, withPdf) {
  const O = oracle(db, clock), P = periods(O.today), w0 = clock + (tz ? " [" + tz + "]" : "") + " ";
  const s = await L.open(OWNER, { db, clock, timezoneId: tz || "Asia/Baku", viewport: { width: 390, height: 844 } });
  let n = 0;
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
    // «Bugün» and two days back
    await L.goSec(p, "today");
    for (let o = 0; o <= 2; o++) {
      if (o) await p.click('#main .sthead [data-act="st-tday"][data-n="-1"]');
      const scr = await settle(p), r = P.today(o), R = O.calc(r, null, "day"), w = w0 + "Bugün-" + o + " " + r.s + ": ";
      check(scr.day && +scr.day[0].v === R.day.n && +scr.day[1].v === R.day.u && +scr.day[2].v === R.day.x, w + "Seans/Uğurlu/Ləğv tiles: app " + JSON.stringify(scr.day) + ", rules " + JSON.stringify(R.day));
      n += compare(w, scr, R, { O });
    }
    // «Bu həftə», then ‹ three finished weeks back (older ones are loaded on demand), and › back again
    const first = {};
    const look = async (sec, o, tag) => {
      const r = sec === "cweek" ? P.cweek : sec === "cmonth" ? P.cmonth : P[sec](o), w = w0 + tag + " " + r.s + "…" + r.end + ": ";
      const scr = await settle(p), R = checkTiles(w, scr, O, r, sec, null);
      n += compare(w, scr, R, { O });
      const sig = JSON.stringify([scr.per, scr.nr, scr.sess, scr.big, scr.svc]);
      if (first[tag]) check(first[tag] === sig, w + "the same numbers after older weeks were loaded");
      first[tag] = sig;
    };
    await L.goSec(p, "cweek"); await look("cweek", 0, "Bu həftə");
    for (let o = 0; o < 3; o++) { await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await look("week", o, "Keçən həftə-" + o); }
    for (let o = 1; o >= 0; o--) { await p.click('#main .sthead [data-act="st-wnav"][data-n="1"]'); await look("week", o, "Keçən həftə-" + o); }
    await p.click('#main .sthead [data-act="st-wnav"][data-n="1"]'); await look("cweek", 0, "Bu həftə");
    await L.goSec(p, "cmonth"); await look("cmonth", 0, "Bu ay");
    let mo = 0;   // as far back as the statistics go (October 2026)
    for (; mo < 3; mo++) { const bk = p.locator('#main .sthead [data-act="st-mnav"][data-n="-1"]'); if (await bk.isDisabled()) break; await bk.click(); await look("month", mo, "Keçən ay-" + mo); }
    check(mo === 3 || P.month(mo - 1).s === P.month(mo).s, w0 + "‹ stops only at the first month of the statistics");
    for (let o = mo - 2; o >= 0; o--) { await p.click('#main .sthead [data-act="st-mnav"][data-n="1"]'); await look("month", o, "Keçən ay-" + o); }
    await p.click('#main .sthead [data-act="st-mnav"][data-n="1"]'); await look("cmonth", 0, "Bu ay");
    await L.goSec(p, "cweek"); await look("cweek", 0, "Bu həftə");

    // ---------- Excel: every sheet cell by cell against the rules ----------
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
      // blocks (title style 7) → tables (title style 12) → rows until an empty row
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
    check(names.slice(0, 5).join(",") === "Bugün,Bu həftə,Keçən həftə,Bu ay,Keçən ay", w0 + "Excel sheets: " + names);
    const B = sheet("Bugün");
    check(B.blocks.length === 8, w0 + "Excel «Bugün»: today and 7 days back: " + B.blocks.length);
    B.blocks.forEach((bl, o) => { const r = P.today(o), R = O.calc(r, null, "day"), w = w0 + "Excel Bugün-" + o + " " + r.s + ": ", g = shape(bl.tables["Günün xülasəsi"]).body[0];
      check(g && +g[1] === R.day.n && +g[2] === R.day.u && +g[3] === R.day.x, w + "Günün xülasəsi: app " + g + ", rules " + JSON.stringify(R.day));
      n += compare(w, xt(bl), R, { O, xls: true }); });
    for (const [nm, sec] of [["Bu həftə", "cweek"], ["Keçən həftə", "week"], ["Bu ay", "cmonth"], ["Keçən ay", "month"]]) {
      const r = sec === "cweek" ? P.cweek : sec === "cmonth" ? P.cmonth : P[sec](0), per = sec === "cweek" || sec === "week" ? "week" : "month", w = w0 + "Excel " + nm + " " + r.s + "…" + r.end + ": ";
      const bl = sheet(nm).blocks[0], R = O.calc(r, null, per), pv = prevOf(r, sec, O.today), Q = pv.end >= ST_START ? O.calc(pv, null, pv.part ? null : per) : null;
      const sm = shape(bl.tables["Dövrün xülasəsi"]).body, get = (lab) => sm.find((x) => x[0] === lab) || [];
      const pc = (x) => (x.NR.n + x.NR.ret ? Math.round(x.NR.ret * 100 / (x.NR.n + x.NR.ret)) + "%" : "—");
      for (const [lab, c, q] of [["Yazdı", R.T.a, Q && Q.T.a], ["Uğurlu", R.T.b, Q && Q.T.b], ["Ləğv", R.T.d, Q && Q.T.d], ["Yeni pasiyent", R.NR.n, Q && Q.NR.n], ["Qayıdan", R.NR.ret, Q && Q.NR.ret], ["Qayıdanların payı", pc(R), Q && pc(Q)]])
        check(get(lab)[1] === String(c) && get(lab)[2] === (q == null ? "—" : String(q)), w + "Dövrün xülasəsi «" + lab + "»: app " + get(lab).slice(1) + ", rules " + [c, q]);
      check(/eyni sayda gün/.test(bl.tables["Dövrün xülasəsi"].note) === !!pv.part, w + "the note says «eyni sayda gün» for a running period: " + bl.tables["Dövrün xülasəsi"].note);
      n += compare(w, xt(bl), R, { O, xls: true });
    }
    if (withPdf) {   // the PDF draws exactly the Excel cells, in order
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300); await p.evaluate(() => { window.__drawn = []; });
      await p.click('[data-act="pdf"]'); await p.locator('#sheet a.primary[download$=".pdf"]').waitFor({ timeout: 60000 });
      const drawn = await p.evaluate(() => window.__drawn.map((d) => d[1]));
      const cells = names.flatMap((nm) => sheet(nm).cells);
      let k = 0; for (const c of cells) { let d = drawn[k++]; while (/^Keçən dövr: /.test(c) && d && d !== c && c.startsWith(d + " ")) d += " " + drawn[k++];   /* 02.01.2027: a long note goes on in a second line */ check(d === c || (d && d.endsWith("…") && c.startsWith(d.slice(0, -1))), w0 + "PDF draws the Excel cell «" + c + "», got «" + d + "» (#" + k + ")"); }
      check(k === drawn.length, w0 + "the PDF has nothing more than the Excel file");
    }
    check(!s.errors.length, w0 + "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  return n;
}

// an agent sees only his own row; a specialist «Sizə kim neçə seans yazıb»
async function others(clock, db) {
  const O = oracle(db, clock), P = periods(O.today);
  let n = 0;
  for (const who of [AGENT, SPEC]) {
    const s = await L.open(who, { db: JSON.parse(JSON.stringify(db)), clock, viewport: { width: 390, height: 844 } }), w0 = clock + " " + (who === AGENT ? "agent" : "specialist") + " ";
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
      for (const [sec, o] of [["today", 0], ["cweek", 0], ["week", 0], ["cmonth", 0], ["month", 0]]) {
        await L.goSec(p, sec); const scr = await settle(p), r = sec === "today" ? P.today(0) : sec === "cweek" ? P.cweek : sec === "cmonth" ? P.cmonth : P[sec](o), w = w0 + sec + " " + r.s + "…" + r.end + ": ";
        if (who === SPEC) {
          const R = O.spec(r, [RA]);
          for (const row of scr.spag.body) { const k = row[0] === "Adsız" ? "-" : Object.keys(O.S).find((z) => O.S[z].name === row[0]), x = R.by[k] || { a: 0, b: 0, d: 0 };
            check(+row[1] === x.a && +row[2] === x.b && +row[3] === x.d, w + "«Sizə kim neçə seans yazıb» " + row[0] + ": app " + row.slice(1) + ", rules " + [x.a, x.b, x.d]); n++; }
          check(scr.spag.body.length === Object.keys(R.by).length || (!Object.keys(R.by).length && scr.spag.body.length <= 1), w + "a row for everyone who wrote for him: " + scr.spag.body.map((x) => x[0]));
          const f = scr.spag.foot[0]; check(+f[1] === R.T.a && +f[2] === R.T.b && +f[3] === R.T.d, w + "Cəmi: app " + f.slice(1) + ", rules " + [R.T.a, R.T.b, R.T.d]);
          continue;
        }
        const R = sec === "today" ? O.calc(r, AGENT, "day") : checkTiles(w, scr, O, r, sec, AGENT);
        if (sec === "today") check(+scr.day[0].v === R.day.n && +scr.day[1].v === R.day.u && +scr.day[2].v === R.day.x, w + "his Seans/Uğurlu/Ləğv: app " + JSON.stringify(scr.day) + ", rules " + JSON.stringify(R.day));
        check(scr.sess.body.length === 1 && scr.sess.body[0][0] === "Nurlana" && scr.big.body.every((x) => x[0] === "Nurlana") && scr.svc.body.every((x) => x[0] === "Nurlana"), w + "only his own rows: " + JSON.stringify([scr.sess.body, scr.big.body.map((x) => x[0])]));
        n += compare(w, scr, R, { O });
      }
      check(!s.errors.length, w0 + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  return n;
}

module.exports = async () => {
  let n = 0;
  const clocks = [["2026-12-17T21:30:00Z", 1, true], ["2026-12-31T19:30:00Z", 2], ["2026-12-31T20:30:00Z", 3], ["2027-01-07T08:00:00Z", 4], ["2027-05-06T20:30:00Z", 5]];
  for (const [clock, sd, pdf] of clocks) {
    const db = gen(clock, 20261218 + sd);
    n += await owner(clock, JSON.parse(JSON.stringify(db)), null, pdf);
    if (sd === 1 || sd === 3) n += await others(clock, db);
    if (sd === 3) n += await owner(clock, JSON.parse(JSON.stringify(db)), "America/Los_Angeles");
  }
  check(n > 800, "rows compared: " + n);
};
