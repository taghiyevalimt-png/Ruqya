// 02.01.2027 (owner) sql/2027-01-02-reg-author.sql: an employee's account deleted in Supabase does not wipe the author of his «Qeydiyyat».
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U, upTo } = require("../dbcopy"), { check } = require("../lib");
const F = "2027-01-02-reg-author.sql", sql = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const A = "a9000000-0000-4000-8000-0000000000a1", B = "a9000000-0000-4000-8000-0000000000b1";
module.exports = async () => {
  const pg = await start(54387); let c;
  try {
    c = await build(pg, "regauthor", { after: upTo("2027-01-01-notes.sql") });
    const run = async (t) => { await c.query("begin"); await c.query(t); await c.query("commit"); }, who = async (id) => (await c.query("select created_by::text u from public.registrations where id=$1", [id])).rows[0].u;
    const add = async (id, ph, u) => { await c.query("insert into public.registrations (id, phone, created_by) values ($1,$2,$3)", [id, ph, u]);
      await c.query("insert into public.audit_log (uid, tbl, op, row_id) select $2,'registrations','INSERT',$1 where not exists (select 1 from public.audit_log where tbl='registrations' and op='INSERT' and row_id=$1 and uid=$2::uuid)", [id, u]); };
    await add(A, "050 123 45 67", U.agentA); await add(B, "050 123 45 68", U.agentB);
    await c.query("delete from auth.users where id=$1", [U.agentA]); check((await who(A)) === null, "before: the account deleted, the author wiped (the error)");
    await run(sql(F)); check((await who(A)) === U.agentA, "the wiped author is back from the journal: " + await who(A)); await run(sql(F));
    await c.query("delete from auth.users where id=$1", [U.agentB]); check((await who(B)) === U.agentB, "after: the author stays when the account is deleted");
    let r = await as(c, "spec", "insert into public.registrations (phone) values ('055 222 33 44') returning created_by::text"); check(r.ok && r.rows[0].created_by === U.spec, "writing works: " + r.error);
    r = await as(c, "spec", "insert into public.registrations (phone, created_by) values ('055 222 33 45','" + U.owner + "') returning created_by::text"); check(!r.ok || r.rows[0].created_by === U.spec, "nobody writes in another's name");
    for (const w of ["pending", "anon"]) { r = await as(c, w, "insert into public.registrations (phone) values ('055 222 33 46')"); check(!r.ok, w + ": refused"); }
    await run(sql("rollback-" + F)); check((await who(B)) === null, "the rollback brings the old link back");
    check((await c.query("select count(*)::int n from pg_constraint where conname='registrations_created_by_fkey'")).rows[0].n === 1, "the link is there again");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
