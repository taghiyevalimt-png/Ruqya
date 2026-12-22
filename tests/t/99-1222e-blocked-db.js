// 22.12 (owner) «Qara siyahı», the database part (sql/2026-12-22-blocked-phones.sql) on the copy database:
//  the table (who reads / adds / removes, the server's own columns, realtime, journal), no booking for a blocked number by
//  anybody but an admin (and what stays allowed), ruqya_patient_marks.cx, deleting a patient's data, the rollback.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, upTo, U, R } = require("../dbcopy"), { check } = require("../lib");
const ROOT = path.join(__dirname, "..", ".."), read = (...f) => fs.readFileSync(path.join(ROOT, ...f), "utf8");
const MIG = "2026-12-22-blocked-phones.sql", MSG = "Pasiyent qara siyahidadir";
module.exports = async () => {
  const pg = await start(54397); let c, c2;
  try {
    c = await build(pg, "blocked", { after: upTo("2026-12-22-anonymize-typed-over.sql") });
    // everything of the structure, the texts and rights of the functions (public and private)
    const print = async () => JSON.stringify([(await c.query(read("scripts", "backup-structure.sql"))).rows,
      (await c.query("select p.oid::regprocedure::text f, md5(replace(pg_get_functiondef(p.oid), chr(13), '')) d, (select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x) a from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','private') and p.prokind = 'f' order by 1")).rows]);
    const before = await print();
    // the user's request; keep = committed, otherwise rolled back
    const run = async (cn, who, q, a, keep) => {
      await cn.query("begin");
      try {
        if (who === "anon") { await cn.query("set local role anon"); await cn.query("select set_config('request.jwt.claims','{\"role\":\"anon\"}',true)"); }
        else { await cn.query("set local role authenticated"); await cn.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U[who], role: "authenticated", ...(who === "guest" ? { sub: U.owner, is_anonymous: true } : {}) })]); }
        const r = await cn.query(q, a); await cn.query(keep ? "commit" : "rollback"); return { ok: true, n: r.rowCount, rows: r.rows };
      } catch (e) { await cn.query("rollback"); return { ok: false, code: e.code, error: e.message }; }
    };
    const tryIt = (who, q, a) => run(c, who, q, a, false);
    const doIt = async (who, q, a) => { const r = await run(c, who, q, a, true); if (!r.ok) throw new Error(who + ": " + q.slice(0, 90) + " → " + r.code + " " + r.error); return r; };
    const ok = (r, m) => check(r.ok && r.n > 0, m + ": " + (r.ok ? "rows " + r.n : r.code + " " + r.error));
    const banned = (r, m) => check(!r.ok && r.code === "P0001" && r.error === MSG, m + ": " + (r.ok ? "allowed, rows " + r.n : r.code + " " + r.error));
    const refused = (r, code, m) => check(!r.ok && r.code === code, m + ": " + (r.ok ? "allowed, rows " + r.n : r.code + " " + r.error));
    let day = 40;   // every booking on its own day: no overlap by chance
    const INS = "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, place, hold_until, follow) values ($1,$2,current_date+$3::int,'11:00',90,$4,$5,0,0,$6,'','ofis',case when $6='hold' then now()+interval '3 days' end,$7)";
    let seq = 0; const nid = () => "c2000000-0000-4000-8000-" + String(++seq).padStart(12, "0");
    const row = (o) => [o.id || nid(), o.r || R.ali, o.day || ++day, o.name || "Bəla", o.phone, o.st || "wait", o.follow || 0];
    const book = async (who, o) => { const a = row(o); await doIt(who, INS, a); return a[0]; };
    const live = (id) => c.query("select * from public.appts where id=$1", [id]).then((r) => r.rows[0]);

    // the new test sees the fault: before the migration nothing stops the agent
    ok(await tryIt("agentA", INS, row({ phone: "050 111 22 33" })), "before the migration the number is booked");
    // bookings from before the block (agentA's): a normal one, a reserve, a cancelled one, a no-show, one of another patient
    const wait = await book("agentA", { phone: "050 111 22 33" }), hold = await book("agentA", { phone: "0501112233", st: "hold" }),
      hold2 = await book("agentA", { phone: "0501112233", st: "hold" }), can = await book("agentA", { phone: "+994501112233", st: "cancel" }),
      nos = await book("agentA", { phone: "0501112233", st: "noshow" }), other = await book("agentA", { phone: "055 444 55 66", name: "Rahat" }),
      mine = await book("spec", { phone: "050 111 22 33" });
    await c.query(read("sql", MIG)); await c.query(read("sql", MIG));   // twice does no harm

    // ---------- the table ----------
    const B = "insert into public.blocked_phones (phone, name, note) values ($1,$2,$3) returning *";
    for (const w of ["agentA", "spec", "pending", "anon", "guest"]) refused(await tryIt(w, B, ["050 111 22 33", "Bəla", ""]), "42501", w + " may not block");
    let r = await doIt("admin2", B, ["+994 (50) 111-22-33", "Bəla", "3 dəfə gəlmədi"]);
    const bid = r.rows[0].id;
    check(r.rows[0].k === "501112233" && r.rows[0].blocked_by === U.admin2 && Math.abs(Date.now() - r.rows[0].created_at) < 60000, "the server writes k, who and when: " + JSON.stringify(r.rows[0]));
    check(r.rows[0].phone === "+994 (50) 111-22-33", "the phone as typed");
    refused(await tryIt("owner", B, ["0501112233", "Başqa", ""]), "23505", "one number once");
    for (const [ph, nm, nt, m] of [["12 34 56", "", "", "6 digits"], ["", "", "", "empty"], ["0".repeat(41), "", "", "41 characters"], ["0551231212", "x".repeat(101), "", "a long name"], ["0551231212", "", "x".repeat(301), "a long note"]])
      refused(await tryIt("owner", B, [ph, nm, nt]), "23514", m);
    ok(await tryIt("owner", "insert into public.blocked_phones (id, phone) values (gen_random_uuid(), '4931234')"), "7 digits, the app's own id, no name");
    for (const [col, v] of [["k", "'000000000'"], ["blocked_by", "'" + U.agentB + "'"], ["created_at", "'2020-01-01'"]])
      refused(await tryIt("owner", `insert into public.blocked_phones (phone, ${col}) values ('0551231212', ${v})`), "42501", "a forged " + col);
    // even with the right to write these columns the server's values win
    await c.query("begin"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U.owner })]);
    r = (await c.query("insert into public.blocked_phones (phone, k, blocked_by, created_at) values ('0551231212','000000000',$1,'2020-01-01') returning k, blocked_by, created_at > now() - interval '1 minute' fresh", [U.agentB])).rows[0]; await c.query("rollback");
    check(r.k === "551231212" && r.blocked_by === U.owner && r.fresh, "the trigger puts the server's values: " + JSON.stringify(r));
    for (const w of ["owner", "admin2", "agentA", "spec", "anon"]) refused(await tryIt(w, "update public.blocked_phones set note='x' where id=$1", [bid]), "42501", w + " may not change a row");
    for (const [w, n] of [["owner", 1], ["admin2", 1], ["agentA", 1], ["spec", 1], ["pending", 0], ["guest", 0]]) { r = await tryIt(w, "select id, phone, k, name, note, blocked_by, created_at from public.blocked_phones"); check(r.ok && r.n === n, w + " reads " + n + ": " + (r.ok ? r.n : r.error)); }
    refused(await tryIt("anon", "select id from public.blocked_phones"), "42501", "no sign-in: nothing");
    for (const w of ["agentA", "spec", "pending"]) { r = await tryIt(w, "delete from public.blocked_phones"); check(r.ok && r.n === 0, w + " removes nothing: " + (r.ok ? r.n : r.error)); }
    const pr = (await c.query("select r, p, has_table_privilege(r, 'public.blocked_phones', p) h from unnest(array['anon','authenticated']) r, unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'" + (+(await c.query("show server_version_num")).rows[0].server_version_num >= 170000 ? ",'MAINTAIN'" : "") + "]) p")).rows.filter((x) => x.h).map((x) => x.r + ":" + x.p).sort().join();
    check(pr === "authenticated:DELETE,authenticated:SELECT", "table rights: " + pr);
    r = (await c.query("select (select count(*)::int from pg_publication_tables where pubname='supabase_realtime' and tablename='blocked_phones') p, relreplident i, relrowsecurity s from pg_class where oid='public.blocked_phones'::regclass")).rows[0];
    check(r.p === 1 && r.i === "d" && r.s, "realtime (a delete carries the id), RLS on: " + JSON.stringify(r));
    for (const f of ["public.ruqya_blocked()", "public.ruqya_blocked_stamp()", "private.ruqya_phone_hit(text,text)"]) for (const w of ["anon", "authenticated"])
      check(!(await c.query("select has_function_privilege($1,$2,'execute') h", [w, f])).rows[0].h, w + " may not call " + f);

    // ---------- a new booking ----------
    const forms = ["050 111 22 33", "0501112233", "+994 50 111 22 33", "994501112233", "00994501112233", "(050) 111-22-33", "501112233", "0501112233 / 055 777 88 99", "055 777 88 99, +994501112233"];
    for (const ph of forms) banned(await tryIt("agentA", INS, row({ phone: ph, name: "Yeni ad" })), "agent, " + ph);
    banned(await tryIt("spec", INS, row({ phone: "0501112233" })), "specialist");
    banned(await tryIt("agentA", INS, row({ phone: "0501112233", st: "hold" })), "a reserve");
    ok(await tryIt("agentA", INS, row({ phone: "0501112234" })), "a number next to it");
    ok(await tryIt("agentA", INS, row({ phone: "111 22 33" })), "only the end of it");
    for (const w of ["owner", "admin2"]) { ok(await tryIt(w, INS, row({ phone: "0501112233" })), w + " may"); ok(await tryIt(w, INS, row({ phone: "0501112233", st: "hold" })), w + " may reserve"); }
    await c.query("begin"); await c.query(INS, row({ phone: "0501112233" })); await c.query("rollback");   // the server itself (no user)
    // blocked is said before «time taken»; a wrong form and another agent's booking are refused as before
    const od = (await c.query("select (date - current_date)::int d from public.appts where id=$1", [other])).rows[0].d;
    banned(await tryIt("agentA", INS, row({ phone: "0501112233", day: od })), "blocked, and the time is taken");
    refused(await tryIt("agentB", "update public.appts set phone='0501112233' where id=$1", [other]), "42501", "somebody else's booking");
    // a short number (7 digits): only exactly that number
    await doIt("owner", B, ["493 12 34", "Qısa", ""]);
    banned(await tryIt("agentA", INS, row({ phone: "4931234" })), "a short number");
    ok(await tryIt("agentA", INS, row({ phone: "012 493 12 34" })), "a longer number that ends with it");

    // ---------- bookings that were there already ----------
    const upd = (who, id, set) => tryIt(who, "update public.appts set " + set + " where id=$1", [id]);
    for (const [set, m] of [["time='15:00', date=date+200", "the time"], ["reader_id='" + R.bos + "'", "the specialist"], ["note='x'", "the note"], ["confirmed=true", "✅"], ["status='cancel'", "cancel"], ["status='noshow'", "no-show"], ["phone='050-111-22-33'", "the same number written otherwise"], ["phone='0557778899'", "a free number"], ["phone='+994 50 111 22 33'", "the same number with +994"], ["phone='050 111 22 33 / 055 777 88 99'", "a second, free number added"]])
      ok(await upd("agentA", wait, set), "stays allowed — " + m);
    ok(await upd("agentB", wait, "confirmed=true"), "another agent's ✅"); ok(await upd("spec", mine, "time='16:00'"), "the specialist's own");
    ok(await upd("agentB", can, "follow=1"), "a follow mark"); ok(await upd("agentA", can, "follow=3"), "«Satış edildi»"); ok(await upd("agentA", can, "status='noshow'"), "cancel → no-show");
    ok(await tryIt("agentA", "delete from public.appts where id=$1", [wait]), "delete");
    ok(await upd("agentA", hold, "note='y'"), "a reserve's note"); ok(await upd("agentA", hold, "date=date+300"), "a reserve's day"); ok(await upd("agentA", hold, "hold_until=now()"), "releasing a reserve");
    ok(await upd("agentA", hold, "hold_until=hold_until-interval '1 day'"), "a shorter reserve");
    for (const [id, set, m] of [[can, "status='wait'", "a cancelled one taken back"], [nos, "status='wait'", "a no-show taken back"], [can, "status='paid'", "taken back as paid"], [hold, "status='wait', hold_until=null", "a reserve becomes a booking"],
      [hold2, "hold_until=hold_until+interval '1 day'", "a longer reserve"], [other, "phone='+994501112233'", "the number typed into a booking"], [other, "phone='0554445566, 0501112233'", "added as a second number"]]) {
      banned(await upd("agentA", id, set), m); ok(await upd("admin2", id, set), "an admin may — " + m); }

    // the upsert the app sends (and repeats when the answer was lost)
    const UPS = INS + " on conflict (id) do update set id=excluded.id, reader_id=excluded.reader_id, date=excluded.date, time=excluded.time, name=excluded.name, phone=excluded.phone, status=excluded.status, note=excluded.note, hold_until=excluded.hold_until";
    const wd = (await c.query("select (date - current_date)::int d from public.appts where id=$1", [wait])).rows[0].d;
    ok(await tryIt("agentA", UPS, row({ id: wait, day: wd, phone: "050 111 22 33" })), "the repeat of a booking saved before the block");
    ok(await tryIt("agentA", UPS, row({ id: wait, day: wd + 300, phone: "050 111 22 33" })), "the repeat with another day");
    banned(await tryIt("agentA", UPS, row({ phone: "0501112233" })), "an upsert of a new booking");
    banned(await tryIt("agentA", UPS, row({ id: can, phone: "+994501112233" })), "an upsert over a cancelled booking");
    banned(await tryIt("agentA", UPS, row({ id: other, phone: "0501112233" })), "an upsert that brings the number");
    refused(await tryIt("agentA", INS, row({ id: wait, phone: "0501112233" })), "23505", "a plain insert with a known id");
    // the row is being deleted at the same moment: the repeat waits and is then a new booking — refused
    const gone = await book("owner", { phone: "0501112233" }); await c.query("update public.appts set created_by=$2 where id=$1", [gone, U.agentA]);
    c2 = await pg.conn("blocked"); await c2.query("begin"); await c2.query("delete from public.appts where id=$1", [gone]);
    const late = run(c, "agentA", UPS, row({ id: gone, phone: "0501112233" }), true);
    await new Promise((s) => setTimeout(s, 400)); await c2.query("commit");
    banned(await late, "a repeat against a delete at the same time"); check(!(await live(gone)), "the booking is not back");

    // the journal, restoring, unblocking
    r = await tryIt("owner", "select op, uid, new->>'phone' p, new->>'k' k, new->>'blocked_by' b from public.audit_log where tbl='blocked_phones' and row_id=$1", [bid]);
    check(r.n === 1 && r.rows[0].op === "INSERT" && r.rows[0].uid === U.admin2 && r.rows[0].k === "501112233", "blocking is in the journal: " + JSON.stringify(r.rows));
    check((await tryIt("agentA", "select id from public.audit_log")).n === 0, "agents do not read the journal");
    await doIt("agentA", "delete from public.appts where id=$1", [wait]);
    await doIt("owner", "select public.ruqya_restore((select max(id) from public.audit_log where tbl='appts' and op='DELETE' and row_id=$1))", [wait]); check(!!(await live(wait)), "an admin restores a deleted booking of a blocked patient");
    r = await doIt("owner", "delete from public.blocked_phones where id=$1 returning id", [bid]); check(r.n === 1, "an admin unblocks");
    r = (await c.query("select id, old from public.audit_log where tbl='blocked_phones' and op='DELETE' and row_id=$1", [bid])).rows;
    check(r.length === 1 && r[0].old.phone === "+994 (50) 111-22-33" && r[0].old.note === "3 dəfə gəlmədi", "unblocking is in the journal with the row: " + JSON.stringify(r));
    refused(await tryIt("owner", "select public.ruqya_restore($1)", [r[0].id]), "22023", "the black list is not «restored»");
    ok(await tryIt("agentA", INS, row({ phone: "0501112233" })), "free again"); ok(await upd("agentA", can, "status='wait'"), "taken back again"); ok(await upd("agentA", hold, "status='wait', hold_until=null"), "the reserve becomes a booking");

    // ---------- marks ----------
    const marks = async (who, m) => { const x = await tryIt(who, "select * from public.ruqya_patient_marks($1) order by k", [m || 5]); check(x.ok, who + " marks: " + x.error); return Object.fromEntries(x.rows.map((y) => [y.k, y])); };
    const key = async (p, n) => (await c.query("select public.ruqya_pkey($1,$2) k", [p, n])).rows[0].k;
    const PH = "070 200 00 0", add = (n, o) => c.query(INS + "", row({ ...o, phone: PH + n, name: "Say" + n }));
    await c.query("set session_replication_role = replica");
    for (const [n, list] of [[1, ["cancel", "cancel"]], [2, ["cancel"]], [3, ["noshow", "noshow", "noshow"]], [4, ["cancel", ["cancel", 3]]], [5, ["cancel", ["cancel", 2]]], [6, ["cancel", "cancel", "cancel"]]])
      for (const s of list) await add(n, { st: Array.isArray(s) ? s[0] : s, follow: Array.isArray(s) ? s[1] : 0, day: n === 6 ? -900 : n === 5 ? -20 : undefined, r: n === 1 ? R.ilkin : R.ali });
    await c.query("set session_replication_role = origin");
    const K = {}; for (let n = 1; n < 7; n++) K[n] = await key(PH + n, "Say" + n);
    let m = await marks("agentB");
    check(m[K[1]] && m[K[1]].cx === 2 && m[K[1]].vip === false && m[K[1]].mine === false, "2 cancelled: " + JSON.stringify(m[K[1]]));
    check(!m[K[2]], "1 cancelled: not in the answer"); check(!m[K[3]], "«Gəlmədi» does not count"); check(!m[K[4]], "«Satış edildi» does not count");
    check(m[K[5]] && m[K[5]].cx === 2, "reminders sent: still cancelled"); check(!m[K[6]], "older than the window");
    check(Object.keys(m[K[1]]).join() === "k,vip,mine,cx", "columns: " + Object.keys(m[K[1]]));
    m = await marks("spec"); check(!m[K[1]] && m[K[5]] && m[K[5]].cx === 2, "a specialist: only his own column");
    m = await marks("agentA"); const kb = await key("0501112233", "Bəla"); check(m[kb] && m[kb].mine && m[kb].cx === 1, "own patient with one cancel: cx 1: " + JSON.stringify(m[kb]));
    check(Object.keys(await marks("pending")).length === 0, "no role: nothing"); refused(await tryIt("anon", "select * from public.ruqya_patient_marks(5)"), "42501", "anon");
    r = await tryIt("agentB", "select k from public.ruqya_patient_marks(5) order by k limit 1 offset 1"); check(r.ok && r.n === 1, "page by page");

    // ---------- deleting a patient's data ----------
    const find = async (...w) => { const h = []; for (const t of ["appts", "blocked_phones", "audit_log"]) for (const x of w) { const n = (await c.query(`select count(*)::int n from public.${t} t where t::text ilike $1`, ["%" + x + "%"])).rows[0].n; if (n) h.push(t + "~" + x + "×" + n); } return h.join(); };
    const wipe = async (p, n) => doIt("owner", "select public.ruqya_anonymize($1)", [await key(p, n)]);
    // alone on the number, blocked, unblocked and blocked again under another spelling
    await book("owner", { phone: "0701234567", name: "Tənha Adam" }); await doIt("owner", B, ["+994701234567", "Tənha", "köhnə söz"]); await doIt("owner", "delete from public.blocked_phones where k='701234567'"); await doIt("owner", B, ["070 123 45 67", "Tənha Adam", "yeni söz"]);
    await wipe("0701234567", "Tənha Adam");
    let h = await find("Tənha", "0701234567", "701234567", "070 123 45 67", "köhnə söz", "yeni söz"); check(h === "", "nothing left: " + h);
    r = (await c.query("select op, coalesce(new, old) v from public.audit_log where tbl='blocked_phones' order by id desc limit 1")).rows[0]; check(r.op === "DELETE" && r.v.name === "Anonim" && r.v.k === "", "the journal keeps the bare fact: " + JSON.stringify(r));
    // a relative still has the number: it stays blocked, without this patient's name
    await book("owner", { phone: "0702223344", name: "Gedən" }); await book("owner", { phone: "+994702223344", name: "Qalan" }); await doIt("owner", B, ["0702223344", "Gedən", "sirr"]);
    await wipe("0702223344", "Gedən");
    r = (await c.query("select name, note, phone from public.blocked_phones where k='702223344'")).rows; h = await find("Gedən", "sirr");
    check(r.length === 1 && r[0].name === "Anonim" && r[0].note === "" && h === "", "the relative's number stays blocked: " + JSON.stringify(r) + " " + h);
    await doIt("owner", "delete from public.blocked_phones where k='702223344'"); await doIt("owner", B, ["0702223344", "Qalan", "onun"]);
    await book("owner", { phone: "0702223344", name: "Üçüncü" }); await wipe("0702223344", "Üçüncü");
    r = (await c.query("select name, note from public.blocked_phones where k='702223344'")).rows[0]; check(r && r.name === "Qalan" && r.note === "onun", "blocked under the relative's name: untouched: " + JSON.stringify(r));
    check((await find("Qalan")).includes("audit_log"), "and the relative's journal too");
    // the number only in the middle of a field with two; and in a deleted / typed-over booking
    await book("owner", { phone: "0703334455, 0559990011", name: "İkili" }); await doIt("owner", B, ["0703334455", "İkili", ""]); await wipe("0703334455, 0559990011", "İkili");
    h = await find("İkili", "703334455"); check(h === "", "the first of two numbers: " + h);
    const x1 = await book("owner", { phone: "0704445566", name: "Silinən" }); await book("owner", { phone: "0704445566", name: "Silinən" }); await doIt("owner", B, ["0704445566", "Silinən", ""]);
    await doIt("owner", "update public.appts set name='Vəli', phone='0709990000' where id=$1", [x1]); await wipe("0704445566", "Silinən");
    h = await find("Silinən", "704445566"); check(h === "", "typed over: " + h); check((await live(x1)).name === "Vəli", "the other patient is untouched");
    check((await c.query("select 1 from public.blocked_phones where k='4931234'")).rowCount === 1, "other blocked numbers stay");
    // many bookings and a long black list: each number is looked for once (a first version read all bookings per journal row: minutes)
    await c.query("set session_replication_role = replica");
    await c.query("insert into public.appts (reader_id, date, time, name, phone, price, share, status) select $1, current_date - 700 + i % 600, '09:00', 'Çox ' || i, '+99477' || lpad(i::text, 7, '0'), 0, 0, 'cancel' from generate_series(1, 12000) i", [R.ali]);
    await c.query("set session_replication_role = origin");
    await c.query("insert into public.blocked_phones (phone) select '+99460' || lpad(i::text, 7, '0') from generate_series(1, 400) i");
    await doIt("owner", B, ["0770000007", "Çox 7", ""]);
    await c.query("set statement_timeout = '5s'"); await wipe("+994770000007", "Çox 7"); await c.query("set statement_timeout = 0");
    check((await c.query("select 1 from public.blocked_phones where k='770000007'")).rowCount === 0, "found among many");
    refused(await tryIt("agentA", "select public.ruqya_anonymize('x1')"), "42501", "an agent may not");

    // ---------- the rollback ----------
    await c.query(read("sql", "rollback-" + MIG)); await c.query(read("sql", "rollback-" + MIG));
    check((await print()) === before, "the rollback brings back exactly the old structure, functions and rights");
    ok(await tryIt("agentA", INS, row({ phone: "4931234" })), "after the rollback the number is booked");
    r = await tryIt("agentA", "select * from public.ruqya_patient_marks(5) limit 1"); check(r.ok && Object.keys(r.rows[0] || {}).join() === "k,vip,mine", "the old answer");
    await c.query(read("sql", MIG)); check((await tryIt("agentA", "select k, cx from public.ruqya_patient_marks(5) limit 1")).ok, "and applied again");
  } finally { if (c2) await c2.end().catch(() => {}); if (c) await c.end().catch(() => {}); await pg.stop(); }
};
