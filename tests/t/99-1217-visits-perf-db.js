// 17.12 (round 3): sql/2026-12-17-visits-perf.sql on a copy of the database.
// 1) Owner 17.12 22:55: a «Satış edildi» row (cancel + follow 3) is a patient visit once it is over — in the VIP marks
//    (ruqya_patient_marks) and in the patients' history (ruqya_hist_patients_page: visits, first / last visit); one later
//    today is not (the server counted it). 2) Speed (R-1204-2, P-08): both now read through SECURITY DEFINER helpers in
//    schema private, which must give every user exactly what row-level security gives him: compared, for every user
//    of the copy and an anonymous session, with the same query run under RLS. anon may not call them at all.
//    Dry run twice, rollback, apply again.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, upTo, as, U, R } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const MIG = "2026-12-17-visits-perf.sql", RB = "rollback-2026-12-17-visits-perf.sql";
// run as a user, or as an anonymous (signed in without an account) session
async function asU(c, who, sql, params) {
  if (who !== "anonuser") return as(c, who, sql, params);
  await c.query("begin");
  try { await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: "a0000000-0000-4000-8000-0000000000ee", role: "authenticated", is_anonymous: true })]);
    const r = await c.query(sql, params); return { ok: true, rows: r.rows };
  } catch (e) { return { ok: false, error: e.message, code: e.code }; } finally { await c.query("rollback"); } }
// the rules written out once more, as plain queries under the caller's row-level security (the reference)
const VISIT = "(a.status not in ('cancel','noshow') or (a.status = 'cancel' and coalesce(a.follow, 0) >= 3 and (a.date < $D or (a.date = $D and public.ruqya_min(a.time) + coalesce(a.duration, 90) <= $T))))";
const refMarks = (m) => "select x.k, x.n >= " + m + " vip, x.my mine from (select public.ruqya_pkey(a.phone, a.name) k, count(*) filter (where a.date <= $D and " + VISIT + ") n, coalesce(bool_or(a.created_by = auth.uid()), false) my from public.appts a where a.date >= $D - 800 and a.status <> 'hold' group by 1) x where x.n >= " + m + " or x.my order by x.k";
const refHist = (before, since, after, lim) => "select public.ruqya_pkey(a.phone, a.name) k, (array_agg(a.name order by a.date desc, a.id))[1] name, (array_agg(a.phone order by a.date desc, a.id) filter (where coalesce(a.phone,'') <> ''))[1] phone, (count(*) filter (where " + VISIT + "))::int n, (count(*) filter (where a.status = 'noshow'))::int noshow, (count(*) filter (where a.status = 'cancel' and coalesce(a.follow, 0) < 3))::int cancel, max(a.date) last, min(a.date) filter (where " + VISIT + ") first, max(a.date) filter (where " + VISIT + ") lastok from public.appts a where public.ruqya_pkey(a.phone, a.name) > '" + after + "' and a.date >= greatest(" + since + ", current_date - 800) and a.date < " + before + " and a.status <> 'hold' group by 1 order by 1 limit " + lim;
const J = (r) => r.ok ? JSON.stringify(r.rows) : "ERROR " + r.error;
module.exports = async () => {
  const pg = await start(54417); let c;
  try {
    c = await build(pg, "visitsperf", { after: upTo("2026-12-22-anonymize-typed-over.sql") });   // its rollback is rehearsed below: not with the newer ruqya_patient_marks (22.12, + cx) on top
    const now = (await c.query("select (now() at time zone 'Asia/Baku')::date::text d, (extract(hour from now() at time zone 'Asia/Baku') * 60 + extract(minute from now() at time zone 'Asia/Baku'))::int t")).rows[0];
    const D = "'" + now.d + "'::date", sub = (s) => s.split("$D").join(D).split("$T").join(String(now.t));
    // patients (rows written past the triggers, like the seed): days from Baku today
    const rows = [
      [R.ali, -10, "10:00", "Satış Bitmiş", "050 111 22 01", "wait", 0, U.agentA], [R.ali, -1, "11:00", "Satış Bitmiş", "050 111 22 01", "cancel", 3, U.agentA],
      [R.ali, -5, "12:00", "Satış Sonra", "050 111 22 02", "wait", 0, U.agentB], [R.ali, 0, "22:30", "Satış Sonra", "050 111 22 02", "cancel", 3, U.agentB],   // over only at 24:00
      [R.ilkin, -4, "10:00", "Yalnız İlkin", "050 111 22 03", "wait", 0, U.agentB], [R.ilkin, -6, "10:00", "Yalnız İlkin", "050 111 22 03", "wait", 0, U.agentB],
      [R.ali, -2, "13:00", "Adi Ləğv", "050 111 22 04", "cancel", 1, U.agentA], [R.ilkin, -3, "14:00", "Gəlməyən", "050 111 22 05", "noshow", 2, U.spec],
    ];
    await c.query("set session_replication_role = replica");
    for (const [rid, d, t, n, p, st, f, by] of rows) await c.query("insert into public.appts (reader_id, date, time, duration, name, phone, price, share, status, follow, note, created_by) values ($1, $2::date + $3::int, $4, 90, $5, $6, 0, 0, $7, $8, '', $9)", [rid, now.d, d, t, n, p, st, f, by]);
    await c.query("set session_replication_role = origin");
    const key = async (p, n) => (await c.query("select public.ruqya_pkey($1, $2) k", [p, n])).rows[0].k;
    const kEnd = await key("050 111 22 01", "Satış Bitmiş"), kLater = await key("050 111 22 02", "Satış Sonra"), kIlk = await key("050 111 22 03", "Yalnız İlkin");
    const BEFORE = D + " + 1", SINCE = D + " - 400";
    const marks = (who) => asU(c, who, "select k, vip, mine from public.ruqya_patient_marks(2) order by k");
    const hist = (who, after, lim) => asU(c, who, "select * from public.ruqya_hist_patients_page(" + BEFORE + ", " + SINCE + ", '" + (after || "") + "', " + (lim || 1000) + ")");
    const behaviour = async (tag) => {
      // 1) the sold rows, as the owner
      const m = await marks("owner"), mk = (k) => m.ok && m.rows.find((x) => x.k === k);
      check(mk(kEnd) && mk(kEnd).vip === true, tag + "VIP: an ended «Satış edildi» is a visit (2 visits): " + J(m));
      check(!mk(kLater), tag + "VIP: a «Satış edildi» later today is not a visit yet (1 visit, no VIP): " + JSON.stringify(mk(kLater)));
      const h = await asU(c, "owner", "select k, n, cancel, last::text, first::text, lastok::text from public.ruqya_hist_patients_page(" + BEFORE + ", " + SINCE + ", '', 1000)"), hk = (k) => h.ok && h.rows.find((x) => x.k === k);
      const e = hk(kEnd), l = hk(kLater);
      check(e && e.n === 2 && e.cancel === 0 && e.lastok === addD(now.d, -1) && e.first === addD(now.d, -10), tag + "history: the ended sale is a visit and the last visit: " + JSON.stringify(e));
      check(l && l.n === 1 && l.cancel === 0 && l.lastok === addD(now.d, -5) && l.last === now.d, tag + "history: the sale later today is no visit yet: " + JSON.stringify(l));
      // 2) every user gets exactly what row-level security lets him read
      for (const who of [...Object.keys(U), "anonuser"]) {
        const a = await marks(who), b = await asU(c, who, sub(refMarks(2)));
        check(a.ok && b.ok && J(a) === J(b), tag + who + ": VIP marks = the same query under RLS: " + J(a).slice(0, 300) + " vs " + J(b).slice(0, 300));
        for (const [after, lim] of [["", 1000], ["", 2], [kEnd, 1000], [kEnd, 1]]) {
          const x = await hist(who, after, lim), y = await asU(c, who, sub(refHist(BEFORE, SINCE, after, lim)));
          check(x.ok && y.ok && J(x) === J(y), tag + who + " page after '" + after + "' lim " + lim + ": history = the same query under RLS: " + J(x).slice(0, 300) + " vs " + J(y).slice(0, 300));
        }
      }
      const sp = await hist("spec"), spm = await marks("spec");
      check(sp.ok && sp.rows.length > 0 && !sp.rows.find((x) => x.k === kIlk) && spm.ok && !spm.rows.find((x) => x.k === kIlk), tag + "a specialist does not see another column's patient");
      const am = await marks("agentA"), bm = await marks("agentB");
      check(am.ok && !am.rows.find((x) => x.k === kLater && x.mine), tag + "agent A: agent B's patient is not «mine»");
      check(bm.ok && bm.rows.find((x) => x.k === kLater && x.mine) && !bm.rows.find((x) => x.k === kEnd && x.mine), tag + "agent B: own patient «mine», agent A's not");
      for (const w of ["pending", "anonuser"]) {
        check((await marks(w)).rows.length === 0 && (await hist(w)).rows.length === 0, tag + w + ": nothing");
      }
      // 3) anon may not call them; the helpers are not callable by anon either
      for (const sql of ["select * from public.ruqya_patient_marks(2)", "select * from public.ruqya_hist_patients_page(current_date, current_date - 400, '', 1000)",
        "select * from private.ruqya_marks_rows(2)", "select * from private.ruqya_hist_page_rows(current_date, current_date - 400, '', 1000)"]) {
        const r = await as(c, "anon", sql);
        check(!r.ok && r.code === "42501", tag + "anon refused: " + sql + " → " + JSON.stringify(r));
      }
      const f = (await c.query("select p.proname, n.nspname, p.prosecdef, p.proconfig::text cfg, p.proacl::text acl from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.proname in ('ruqya_patient_marks','ruqya_hist_patients_page','ruqya_marks_rows','ruqya_hist_page_rows') order by 1")).rows;
      check(f.length === 4 && f.every((x) => (x.nspname === "private") === x.prosecdef && /search_path=\\"\\"/.test(x.cfg) && /authenticated=X/.test(x.acl) && !/anon=|(^|[{,])=X/.test(x.acl)),
        tag + "public ones SECURITY INVOKER, helpers SECURITY DEFINER in private, search_path '', signed-in users only: " + JSON.stringify(f));
    };
    await behaviour("");
    // dry run twice (safe to run again), rollback, apply again
    await c.query("begin"); await c.query(SQL(MIG)); await c.query(SQL(MIG)); await c.query("rollback");
    await c.query(SQL(RB));
    const old = await marks("owner");
    check(old.ok && old.rows.find((x) => x.k === kLater && x.vip), "rollback: the previous rule is back (the sale later today counted)");
    check(+(await c.query("select count(*) n from pg_proc where proname in ('ruqya_marks_rows','ruqya_hist_page_rows')")).rows[0].n === 0, "rollback: the helpers are gone");
    await c.query(SQL(MIG)); await c.query(SQL(MIG));
    await behaviour("again: ");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
function addD(d, n) { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
