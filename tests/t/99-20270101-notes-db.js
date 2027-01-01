// 01.01.2027 (owner) «Qeydlər», the database part (sql/2027-01-01-notes.sql) on the copy database: nobody but the specialist himself
// reads or changes his folders and notes, the server's own columns, a changed role, text only (and the same signs as in the app), limits
// and two phones at once, updated_at as the version of a note, deleting a folder / an account, the journal, what Supabase's
// advisors look at, a second run and the rollback; the fake server of tests/lib.js gives the same answers.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, upTo, U } = require("../dbcopy"), L = require("../lib"), { check } = L;
const ROOT = path.join(__dirname, "..", ".."), read = (...f) => fs.readFileSync(path.join(ROOT, ...f), "utf8");
const MIG = "2027-01-01-notes.sql", F1 = "a5000000-0000-4000-8000-000000000001", F2 = "a5000000-0000-4000-8000-000000000002", N1 = "a6000000-0000-4000-8000-000000000001", N2 = "a6000000-0000-4000-8000-000000000002";
const id = (n) => "a7000000-0000-4000-8000-" + String(n).padStart(12, "0");
module.exports = async () => {
  const pg = await start(54398); let c, c2, c3;
  try {
    // ---------- the migration: twice, back, and again ----------
    c3 = await build(pg, "notesmig", { after: upTo("2026-12-30-brk-grants.sql") });
    const print = async () => JSON.stringify([(await c3.query(read("scripts", "backup-structure.sql"))).rows, (await c3.query("select p.oid::regprocedure::text f, p.proacl::text a from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') order by 1")).rows]);
    const p0 = await print(); await c3.query(read("sql", MIG)); const p1 = await print();
    check(p0 !== p1, "the migration does something");
    await c3.query(read("sql", MIG)); check(await print() === p1, "a second run changes nothing");
    await c3.query(read("sql", "rollback-" + MIG)); check(await print() === p0, "the rollback leaves the structure as it was");
    await c3.query(read("sql", "rollback-" + MIG)); await c3.query(read("sql", MIG)); check(await print() === p1, "and the migration again gives the same");
    await c3.end(); c3 = null;

    c = await build(pg, "notesdb"); c2 = await pg.conn("notesdb");
    const ses = async (cn, who) => {
      await cn.query("begin");
      if (who === "anon") { await cn.query("set local role anon"); await cn.query("select set_config('request.jwt.claims','{\"role\":\"anon\"}',true)"); return; }
      await cn.query("set local role authenticated");
      await cn.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U[who === "guest" ? "spec2" : who], role: "authenticated", ...(who === "guest" ? { is_anonymous: true } : {}) })]);
    };
    const run = async (who, q, a, keep) => {
      try { await ses(c, who); const r = await c.query(q, a); await c.query(keep ? "commit" : "rollback"); return { ok: true, n: r.rowCount, rows: r.rows }; }
      catch (e) { await c.query("rollback"); return { ok: false, code: e.code, error: e.message }; }
    };
    const say = (r) => (r.ok ? "rows " + r.n : r.code + " " + r.error);
    const keep = async (who, q, a) => { const r = await run(who, q, a, true); check(r.ok, who + " " + q.slice(0, 80) + ": " + say(r)); return r; };
    const refused = (r, code, m) => check(!r.ok && r.code === code, m + ": " + say(r));
    const body = async (i) => (await c.query("select * from public.notes where id=$1", [i])).rows[0];

    // ---------- whose ----------
    for (const who of ["spec", "agentA", "agentB", "admin2", "owner", "pending", "guest", "anon"]) for (const [t, i, col] of [["note_folders", F1, "name"], ["notes", N1, "title"]]) {
      for (const [q, a] of [[`select * from public.${t} where id=$1`, [i]], [`update public.${t} set ${col}='x' where id=$1`, [i]], [`delete from public.${t} where id=$1`, [i]]]) {
        const r = await run(who, q, a); check(who === "anon" ? r.code === "42501" : r.ok && r.n === 0, who + " " + q + ": " + say(r)); }
    }
    for (const who of ["agentA", "admin2", "owner", "pending", "guest", "anon"]) {
      refused(await run(who, "insert into public.note_folders (name) values ('X')"), "42501", who + " makes no folder");
      refused(await run(who, "insert into public.notes (folder_id, title) values ($1,'X')", [F1]), "42501", who + " writes no note");
    }
    let r = await run("spec2", "select f.owner, n.owner o2 from public.note_folders f join public.notes n on n.folder_id=f.id");
    check(r.n === 1 && r.rows[0].owner === U.spec2 && r.rows[0].o2 === U.spec2, "a specialist sees his own: " + JSON.stringify(r.rows));

    // ---------- the server's own columns ----------
    for (const [t, cols, vals] of [["note_folders", "name", "'X'"], ["notes", "folder_id, title", `'${F2}','X'`]]) for (const [k, v] of [["owner", `'${U.spec2}'`], ["created_at", "now()"], ["updated_at", "now()"]]) {
      refused(await run("spec", `insert into public.${t} (${cols}, ${k}) values (${vals}, ${v})`), "42501", t + ": a forged " + k);
      refused(await run("spec", `update public.${t} set ${k}=${v}`), "42501", t + ": " + k + " may not be changed");
    }
    for (const t of ["note_folders", "notes"]) { refused(await run("spec", `update public.${t} set id=gen_random_uuid()`), "42501", t + ": id may not be changed"); refused(await run("spec", `truncate public.${t}`), "42501", t + ": no truncate"); }
    // even with the right to write them (the database owner's session with this user's claims) the trigger's values win
    await c.query("begin"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U.spec })]);
    r = (await c.query("insert into public.note_folders (name, owner, created_at, updated_at) values ('X',$1,'2020-01-01','2020-01-01') returning owner, created_at > now()-interval '1 minute' a, updated_at > now()-interval '1 minute' b", [U.spec2])).rows[0];
    const r2 = (await c.query("update public.note_folders set id=gen_random_uuid(), owner=$1, created_at='2020-01-01' where id=$2 returning id, owner, created_at > '2021-01-01' a", [U.spec2, F2])).rows[0]; await c.query("rollback");
    check(r.owner === U.spec && r.a && r.b && r2.id === F2 && r2.owner === U.spec && r2.a, "the trigger puts the server's values: " + JSON.stringify([r, r2]));
    // another's folder: for a new note and for a move; a folder that is not there answers the same
    for (const f of [F1, id(999)]) { refused(await run("spec", "insert into public.notes (folder_id, title) values ($1,'X')", [f]), "23503", "a note into a folder not his");
      refused(await run("spec", "update public.notes set folder_id=$1 where id=$2", [f, N2]), "23503", "a move into a folder not his"); }
    // upsert: another's row, and his own (the app does not use it: «id» may not be written again)
    refused(await run("spec", "insert into public.notes (id, folder_id, title) values ($1,$2,'X') on conflict (id) do update set title=excluded.title, folder_id=excluded.folder_id", [N1, F2]), "42501", "an upsert over another's note");
    refused(await run("spec", "insert into public.notes (id, folder_id, title) values ($1,$2,'X') on conflict (id) do update set id=excluded.id, title=excluded.title", [N2, F2]), "42501", "PostgREST's merge upsert");
    refused(await run("spec", "insert into public.notes (id, folder_id, title) values ($1,$2,'X')", [N1, F2]), "23505", "another's id");
    check((await body(N1)).title === "Fələq", "another's note is as it was");

    // ---------- the role ----------
    for (const role of ["agent", "admin", null]) {
      await c.query("update public.staff set role=$1 where id=$2", [role, U.spec]);
      for (const t of ["note_folders", "notes"]) { r = await run("spec", "select id from public." + t); check(r.ok && r.n === 0, "as " + role + " he sees none"); r = await run("spec", "delete from public." + t); check(r.ok && r.n === 0, "as " + role + " he deletes none"); }
      refused(await run("spec", "insert into public.notes (folder_id, title) values ($1,'X')", [F2]), "42501", "as " + role + " he writes none");
    }
    await c.query("update public.staff set role='specialist' where id=$1", [U.spec]);
    r = await run("spec", "select id from public.notes"); check(r.n === 1, "a specialist again: his notes are there");

    // ---------- text only ----------
    // every sign one by one: what the database refuses = what the app takes out (NT_EMO) = what the fake refuses
    const js = /var NT_EMO=(\/.*?\/)g;/.exec(read("index.html"))[1], emo = new RegExp(js.slice(1, -1));
    const fn = (await c.query("select pg_get_functiondef('public.ruqya_note_rules'::regproc) d")).rows[0].d, cls = /t ~ '(\[.*?\])'/.exec(fn)[1];
    const db = new Set((await c.query("select g from generate_series(1, 1114111) g where not g between 55296 and 57343 and chr(g) ~ $1", [cls])).rows.map((x) => +x.g));
    const diff = [], lost = [];
    for (let g = 1; g <= 0x10FFFF; g++) { if (g >= 0xD800 && g <= 0xDFFF) continue; const s = String.fromCodePoint(g);
      if (emo.test(s) !== db.has(g)) diff.push(g.toString(16)); if (/\p{Emoji_Presentation}/u.test(s) && !db.has(g)) lost.push(g.toString(16)); }
    check(!diff.length, "the app and the database take the same signs: " + diff.slice(0, 20)); check(!lost.length, "every picture emoji is refused: " + lost.slice(0, 20));
    const fine = []; for (const [a, b] of [[0x600, 0x6FF], [0x750, 0x77F], [0x870, 0x8FF], [0xFB50, 0xFDFF], [0xFE70, 0xFEFC], [0x200B, 0x200F], [0x2010, 0x2027], [0x2190, 0x21FF], [0x20, 0x17F], [0x400, 0x52F]]) for (let g = a; g <= b; g++) { fine.push(g); }
    check(!fine.some((g) => db.has(g)), "the Arabic signs, dashes, quotes, arrows and letters pass");
    const AY = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ۝ ۞ ۩ ﷽ ﷺ ﴿١﴾ ۖ ۗ ۚ ۛ ۜ ۭ می‌خواهم ه‍ «Əzümçüş» — “№ 3” → ° • 100%\n\tТекст";
    r = await keep("spec", "insert into public.notes (id, folder_id, title, body) values ($1,$2,$3,$4) returning title, body", [id(1), F2, "Ayətəl-Kürsi ﷺ", AY]);
    check(r.rows[0].body === AY, "an ayah comes back sign for sign");
    for (const e of ["😀", "❤️", "❤", "🕋", "👨‍👩‍👧", "🇦🇿", "3️⃣", "⭐", "☪", "\uFFFC"]) {
      refused(await run("spec", "insert into public.notes (folder_id, title, body) values ($1,'X',$2)", [F2, "a " + e]), "23514", "emoji in the text " + e);
      refused(await run("spec", "update public.notes set title=$1 where id=$2", ["a" + e, N2]), "23514", "emoji in the title " + e);
      refused(await run("spec", "insert into public.note_folders (name) values ($1)", ["a" + e]), "23514", "emoji in the folder's name " + e);
    }
    for (const e of ["", "  ", "\n", "\u00a0", "\u200d\u200d", "\u200c", "\ufeff", "x".repeat(61), " ".repeat(70) + "x"]) refused(await run("spec", "insert into public.note_folders (name) values ($1)", [e]), "23514", "a folder's name " + JSON.stringify(e).slice(0, 20));
    for (const e of ["", " \u200e ", "x".repeat(121)]) refused(await run("spec", "insert into public.notes (folder_id, title) values ($1,$2)", [F2, e]), "23514", "a title " + JSON.stringify(e).slice(0, 20));
    refused(await run("spec", "update public.notes set body=repeat('x',20001) where id=$1", [N2]), "23514", "a text of 20 001"); check((await run("spec", "update public.notes set body=repeat('ə',20000), title=repeat('ş',120) where id=$1", [N2])).ok, "20 000 pass");

    // ---------- updated_at: the version of a note ----------
    const ver = async () => (await c.query("select to_json(updated_at)#>>'{}' v from public.notes where id=$1", [N2])).rows[0].v;
    const v0 = await ver(); r = await keep("spec", "update public.notes set body='1' where id=$1 and updated_at=$2 returning to_json(updated_at)#>>'{}' v", [N2, v0]);
    check(r.n === 1 && r.rows[0].v !== v0, "the version as sent to the phone finds the row: " + v0); r = await run("spec", "update public.notes set body='2' where id=$1 and updated_at=$2", [N2, v0]); check(r.ok && r.n === 0, "the older version does not");
    await c.query("set session_replication_role=replica; update public.notes set updated_at=now()+interval '1 hour' where id='" + N2 + "'; set session_replication_role=origin");   // the server's clock was set back
    const v1 = (await c.query("select updated_at::text v from public.notes where id=$1", [N2])).rows[0].v; r = await keep("spec", "update public.notes set body='3' where id=$1 returning updated_at > $2::timestamptz later", [N2, v1]); check(r.rows[0].later, "every change has a later time, whatever the clock");
    // two phones save over the same version at once: one wins, the other gets no row
    const v2 = await ver(); await ses(c, "spec"); await ses(c2, "spec");
    await c.query("update public.notes set body='A' where id=$1 and updated_at=$2", [N2, v2]); const other = c2.query("update public.notes set body='B' where id=$1 and updated_at=$2", [N2, v2]); await new Promise((q) => setTimeout(q, 150)); await c.query("commit"); const o = await other; await c2.query("commit");
    check(o.rowCount === 0 && (await body(N2)).body === "A", "two phones at once: the second is told, nothing is lost");

    // ---------- limits, and two inserts at once ----------
    await c.query("set session_replication_role=replica"); await c.query("insert into public.note_folders (owner, name) select $1, 'q'||g from generate_series(1,98) g", [U.spec]); await c.query("set session_replication_role=origin");   // 99
    const race = async (q, a, b, want) => { await ses(c, "spec"); await ses(c2, "spec"); await c.query(q, a); const p = c2.query(q, b).then(() => "ok", (e) => e.code); await new Promise((z) => setTimeout(z, 150)); await c.query("commit"); const x = await p; await c2.query(x === "ok" ? "commit" : "rollback"); check(x === "54000", want + ": " + x); };
    await race("insert into public.note_folders (name) values ($1)", ["100"], ["101"], "the 101st folder, two at once");
    check((await run("spec", "update public.note_folders set name='yeni' where id=$1", [F2])).n === 1, "at the limit a folder can be renamed"); check((await run("spec2", "insert into public.note_folders (name) values ('X')")).ok, "another person has his own limit");
    await c.query("set session_replication_role=replica"); await c.query("insert into public.notes (owner, folder_id, title) select $1, $2, 'n'||g from generate_series(1,997) g", [U.spec, F2]); await c.query("set session_replication_role=origin");   // 999
    await race("insert into public.notes (folder_id, title) values ('" + F2 + "',$1)", ["1000"], ["1001"], "the 1001st note, two at once");
    check((await run("spec", "update public.notes set body='x' where id=$1", [N2])).n === 1, "at the limit a note can be changed");
    r = await run("spec2", "insert into public.notes (folder_id, title, body) select $1, 'n'||g, repeat('x',20000) from generate_series(1,75) g", [F1]); refused(r, "54000", "more than 1 500 000 signs, in one request too");
    check((await run("spec2", "insert into public.notes (folder_id, title, body) select $1, 'n'||g, repeat('x',20000) from generate_series(1,74) g", [F1])).ok, "less passes");

    // ---------- deleting ----------
    r = await keep("spec", "delete from public.note_folders where id=$1", [F2]); check(r.n === 1 && !(await body(N2)), "a folder goes with its notes");
    check((await body(N1)) && (await c.query("select count(*)::int n from public.notes where owner=$1", [U.spec])).rows[0].n === 0, "only its own");
    await c.query("delete from auth.users where id=$1", [U.spec]); check((await c.query("select count(*)::int n from public.note_folders where owner=$1", [U.spec])).rows[0].n === 0 && await body(N1), "a deleted account leaves no notes behind, the others keep theirs");

    // ---------- the journal, realtime, rights, what the advisors look at ----------
    check((await c.query("select count(*)::int n from public.audit_log where tbl in ('notes','note_folders')")).rows[0].n === 0, "nothing in the journal");
    check((await c.query("select 1 from pg_publication_tables where tablename in ('notes','note_folders')")).rowCount === 0, "not in realtime");
    r = (await c.query("select has_function_privilege('anon','private.ruqya_is_spec()','execute') a, has_function_privilege('authenticated','private.ruqya_is_spec()','execute') b, has_function_privilege('authenticated','public.ruqya_note_rules()','execute') d, has_function_privilege('anon','public.ruqya_note_rules()','execute') e")).rows[0];
    check(!r.a && r.b && !r.d && !r.e, "execute: " + JSON.stringify(r));
    r = (await c.query("select proname, proconfig::text p from pg_proc where proname in ('ruqya_is_spec','ruqya_note_rules')")).rows; check(r.length === 2 && r.every((x) => /search_path=/.test(x.p || "")), "search_path is set: " + JSON.stringify(r));
    r = (await c.query("select c.relname||'.'||k.conname x from pg_constraint k join pg_class c on c.oid=k.conrelid where k.contype='f' and c.relname in ('notes','note_folders') and not exists (select 1 from pg_index i where i.indrelid=k.conrelid and (i.indkey::int2[])[0:cardinality(k.conkey)-1] @> k.conkey)")).rows; check(!r.length, "every foreign key has its index: " + JSON.stringify(r));
    r = (await c.query("select tablename, policyname, coalesce(qual,'')||coalesce(with_check,'') q from pg_policies where tablename in ('notes','note_folders')")).rows;
    check(r.length === 4 && r.every((x) => !/auth\.(uid|jwt)\(\)|ruqya_is_spec\(\)/.test(x.q.replace(/\( ?SELECT (auth\.(uid|jwt)\(\)|private\.ruqya_is_spec\(\))/g, ""))), "the policies ask once per request, not per row: " + JSON.stringify(r));
    r = (await c.query("select relname, relrowsecurity x from pg_class where relname in ('notes','note_folders')")).rows; check(r.every((x) => x.x), "row-level security is on");

    await fake();
  } finally { for (const x of [c, c2, c3]) if (x) await x.end().catch(() => {}); await pg.stop(); }
};
// the same through the fake server (answers of PostgREST: 42501 → 403, 23514 → 400, 23503 / 23505 → 409, 54000 → 413)
async function fake() {
  const db = L.seed(), ctl = { uid: L.SPEC }, hs = [];
  await L.attach({ route: async (p, h) => { hs.push([p, h]); }, routeWebSocket: async () => {} }, db, ctl);
  const h = hs.find(([p]) => /supabase\.co/.test(String(p)))[1];
  const q = (who, method, p, body, rep = true) => { ctl.uid = who; return new Promise((res) => h({ request: () => ({ url: () => "https://ldkhdeehrrajvgrtieal.supabase.co/rest/v1" + p, method: () => method, headers: () => (rep ? { prefer: rep === true ? "return=representation" : rep } : {}), postData: () => (body ? JSON.stringify(body) : null) }), fulfill: async (o) => res([o.status, o.body ? JSON.parse(o.body) : null]), abort: () => res([0]) })); };
  const is = (a, st, code, m) => check(a[0] === st && (!code || (a[1] && a[1].code === code)), "fake: " + m + ": " + JSON.stringify(a).slice(0, 200));
  is(await q(L.SPEC, "POST", "/note_folders?select=id,name", { id: id(1), name: "Gözdəymə" }), 201, 0, "a folder");
  let a = await q(L.SPEC, "POST", "/notes?select=*", { id: id(2), folder_id: id(1), title: "Fələq", body: "قُلْ" }); is(a, 201, 0, "a note"); const v = a[1][0].updated_at;
  for (const w of [L.AGENT, L.OWNER]) { a = await q(w, "GET", "/notes?select=id"); check(a[1].length === 0, "fake: others see none"); is(await q(w, "POST", "/note_folders", { name: "X" }), 403, "42501", "others write none"); }
  is(await q(L.SPEC, "POST", "/notes", { folder_id: id(9), title: "X" }), 409, "23503", "no such folder"); is(await q(L.SPEC, "POST", "/notes", { id: id(2), folder_id: id(1), title: "X" }), 409, "23505", "the same id");
  is(await q(L.SPEC, "POST", "/notes", { folder_id: id(1), title: "X", owner: L.AGENT }), 403, "42501", "a forged owner"); is(await q(L.SPEC, "PATCH", "/notes?id=eq." + id(2), { updated_at: v }), 403, "42501", "a forged updated_at");
  is(await q(L.SPEC, "POST", "/notes?on_conflict=id", { id: id(2), folder_id: id(1), title: "X" }, "resolution=merge-duplicates"), 403, "42501", "a merge upsert");
  is(await q(L.SPEC, "PATCH", "/notes?id=eq." + id(2), { title: "😀" }), 400, "23514", "emoji"); is(await q(L.SPEC, "PATCH", "/note_folders?id=eq." + id(1), { name: "\u200d" }), 400, "23514", "an empty name"); is(await q(L.SPEC, "PATCH", "/notes?id=eq." + id(2), { body: "x".repeat(20001) }), 400, "23514", "a long text");
  const u = "/notes?select=id,updated_at&id=eq." + id(2) + "&updated_at=eq."; a = await q(L.SPEC, "PATCH", u + encodeURIComponent(v), { body: "1" }); check(a[1].length === 1 && a[1][0].updated_at !== v, "fake: a change moves updated_at: " + JSON.stringify(a)); a = await q(L.SPEC, "PATCH", u + encodeURIComponent(v), { body: "2" }); check(a[0] === 200 && a[1].length === 0, "fake: the older version finds nothing");
  for (let i = 0; i < 99; i++) db.note_folders.push({ id: id(100 + i), owner: L.SPEC, name: "q" + i, created_at: v, updated_at: v }); is(await q(L.SPEC, "POST", "/note_folders", { name: "X" }), 413, "54000", "the 101st folder");
  is(await q(L.SPEC, "DELETE", "/note_folders?id=eq." + id(1), undefined, false), 204, 0, "the folder is deleted"); check(db.notes.length === 0, "fake: its notes go with it");
}
