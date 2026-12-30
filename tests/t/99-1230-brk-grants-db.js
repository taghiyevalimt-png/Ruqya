// 30.12 (owner): an admin chooses who may change the breaks of a specialist — the database part (sql/2026-12-30-brk-grants.sql).
// Nothing chosen: as before. Chosen: admins, the specialist himself and the people listed; nobody else, by no way round (moving a break
// to him, a break for everybody). Only admins write the choice. The rollback gives the old rule back.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U, R } = require("../dbcopy"), { check } = require("../lib");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54398); let c;
  try {
    c = await build(pg, "brkgrants");
    const run = async (who, q, a, anon) => { await c.query("begin");
      try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U[who] || who, role: "authenticated", is_anonymous: !!anon })]);
        const r = await c.query(q, a); await c.query("rollback"); return r.rowCount; } catch (e) { await c.query("rollback"); return "x " + e.code; } };
    const own = (await c.query("select r.id from public.readers r join public.staff s on s.id = $1 and lower(btrim(s.name)) = lower(btrim(r.name))", [U.spec])).rows[0].id;
    const other = Object.values(R).find((x) => x !== own), B = "e1000000-0000-4000-8000-000000000001", B2 = "e1000000-0000-4000-8000-000000000002", BA = "e1000000-0000-4000-8000-000000000003";
    await c.query("delete from public.breaks");
    for (const [id, r] of [[B, own], [B2, other], [BA, null]]) await c.query("insert into public.breaks (id, title, start_time, end_time, reader_id) values ($1,'Namaz','12:00','12:30',$2)", [id, r]);
    const ins = (w, r) => run(w, "insert into public.breaks (id, title, start_time, end_time, reader_id) values (gen_random_uuid(),'N','13:00','13:30',$1)", [r]);
    const upd = (w, id) => run(w, "update public.breaks set title='Y' where id=$1", [id]), del = (w, id) => run(w, "delete from public.breaks where id=$1", [id]);
    const all = async (w, r, id) => [await ins(w, r), await upd(w, id), await del(w, id)].join();
    const YES = "1,1,1", NO = "x 42501,0,0", set = (v) => c.query("insert into public.app_settings (id, value) values ('brk_grants', $1) on conflict (id) do update set value = excluded.value", [JSON.stringify(v)]);
    const eq = async (w, r, id, want, m) => { const g = await all(w, r, id); check(g === want, m + " [" + w + "]: " + g); };
    const before = async (t) => { for (const w of ["owner", "admin2", "agentA", "agentB"]) { await eq(w, own, B, YES, t); await eq(w, other, B2, YES, t); await eq(w, null, BA, YES, t + ", for everybody"); }
      await eq("spec", own, B, YES, t + ", his own"); await eq("spec", other, B2, NO, t + ", a colleague's"); await eq("spec", null, BA, NO, t + ", for everybody"); };
    await before("nothing chosen");
    await set({ r: { [own]: [U.agentB] } });
    for (const w of ["owner", "admin2", "agentB", "spec"]) await eq(w, own, B, YES, "chosen: agentB");
    await eq("agentA", own, B, NO, "not chosen"); await eq("agentA", other, B2, YES, "the other specialists as before");
    await eq("agentA", null, BA, NO, "a break for everybody would close him too"); await eq("agentB", null, BA, YES, "may change all");
    check(await run("agentA", "update public.breaks set reader_id=$1 where id=$2", [own, B2]) === "x 42501", "a break cannot be moved to him");
    check(await run("agentA", "update public.breaks set reader_id=null where id=$1", [B2]) === "x 42501", "…nor made one for everybody");
    check(await run("agentA", "select id from public.breaks") === 3, "everybody still sees all breaks");
    await set({ r: { [other]: [U.spec] } });
    await eq("spec", other, B2, YES, "a specialist may be chosen for a colleague"); await eq("spec", null, BA, NO, "…but not for everybody"); await eq("agentA", other, B2, NO, "agents not chosen");
    await set({ r: { [own]: [], [other]: "x" } });
    await eq("agentA", own, B, NO, "nobody chosen"); await eq("spec", own, B, YES, "nobody chosen, himself"); await eq("agentA", other, B2, YES, "a broken value: as nothing chosen");
    await set({ r: { [own]: [U.agentA] } });
    await c.query("update public.staff set role = null where id = $1", [U.agentA]); await eq("agentA", own, B, NO, "a role taken away"); await c.query("update public.staff set role = 'agent' where id = $1", [U.agentA]);
    check(await run("agentA", "delete from public.breaks where id=$1", [B], true) === 0, "an anonymous session: nothing");
    for (const w of ["agentA", "spec"]) check(await run(w, "update public.app_settings set value='{\"r\":{}}' where id='brk_grants'") === 0, w + " cannot change the choice");
    check(await run("admin2", "update public.app_settings set value='{\"r\":{}}' where id='brk_grants'") === 1, "an admin can");
    const acl = (await c.query("select has_function_privilege('anon','private.ruqya_brk_readers()','execute') a, has_function_privilege('anon','private.ruqya_brk_all()','execute') b")).rows[0]; check(!acl.a && !acl.b, "anon cannot run the helpers");
    await c.query("update public.readers set archived = true where id = $1", [own]); await eq("agentB", null, BA, YES, "a specialist off the list does not count"); await c.query("update public.readers set archived = false where id = $1", [own]);
    await c.query(read("2026-12-30-brk-grants.sql")); await eq("agentB", own, B, NO, "run again: the choice stays");
    await c.query(read("rollback-2026-12-30-brk-grants.sql")); await before("after the rollback");
    check((await c.query("select 1 from public.app_settings where id='brk_grants'")).rowCount === 0, "the rollback removes the row");
    await c.query(read("2026-12-30-brk-grants.sql")); await before("applied again");
  } finally { if (c) await c.end(); await pg.stop(); }
};
