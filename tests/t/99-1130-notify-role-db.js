// 30.11 (errors): a calendar column's notices went to any account with the column's name that was not an agent — also
// one whose role was taken away (a person who left). sql/2026-11-notify-role.sql: only a specialist (or an admin with
// that name) — as seeing the sessions. Checked through what the Android check (ruqya_notify_poll) and Web Push
// (ruqya_notify_due) would send; rollback.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, U, R, upTo } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54399); let c;
  try {
    c = await build(pg, "ntfrole", { after: upTo("2026-12-report-no-kassa.sql") });   /* 08.12: the copy before the notifications were dropped */
    await c.query(SQL(process.env.RED ? "rollback-2026-11-notify-role.sql" : "2026-11-notify-role.sql"));   // RED=1: before the fix
    const bd = "(now() at time zone 'Asia/Baku')::date";
    await c.query("insert into private.notify_cfg (cron_secret, vapid_public, vapid_private) values ('s3cret', 'BPUB', 'PRIV') on conflict do nothing");
    await c.query("set session_replication_role = replica");
    // a column named like the account without a role (someone who left), and the specialist's own column (Əli)
    await c.query("insert into public.readers (id, name) values ('b0000000-0000-4000-8000-0000000000e1', 'Gözləyən')");
    const ins = `insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, created_by, created_at)
      values (gen_random_uuid(), $1, ${bd} + 1, '12:00', 60, $2, '050 000 11 22', 0, 0, 'wait', '', $3, now())`;
    await c.query("delete from public.appts");
    await c.query(ins, ["b0000000-0000-4000-8000-0000000000e1", "Gizli Pasiyent", U.agentA]);
    await c.query(ins, [R.ali, "Əlinin Pasiyenti", U.agentA]);
    await c.query("set session_replication_role = origin");
    for (const u of [U.pending, U.spec]) {
      await c.query("insert into public.notify_prefs (user_id, remind_min, on_new, new_since) values ($1, 1440, true, now() - interval '1 hour') on conflict (user_id) do update set remind_min = 1440, on_new = true, new_since = now() - interval '1 hour'", [u]);
      await c.query("insert into public.notify_devices (user_id) values ($1)", [u]);
      await c.query("insert into public.push_subs (endpoint, user_id, p256dh, auth) values ($1, $2, $3, 'AAAAAAAAAAAAAAAAAAAAAA')", ["https://push.example/" + u.slice(-4), u, "B" + "A".repeat(86)]);
    }
    const poll = async (u) => { const t = (await c.query("select token from public.notify_devices where user_id = $1", [u])).rows[0].token; return (await c.query("select public.ruqya_notify_poll($1) p", [t])).rows[0].p; };
    const pp = await poll(U.pending), ps = await poll(U.spec);
    check(!pp.upcoming.length && !pp.news.length, "an account without a role gets nothing about the column with his name: " + JSON.stringify(pp));
    check(ps.upcoming.length === 1 && ps.news.length === 1 && /Əlinin/.test(ps.news[0].text), "the specialist still gets his own: " + JSON.stringify(ps));
    await c.query("begin"); await c.query("set local role service_role");
    const d = (await c.query("select public.ruqya_notify_due('s3cret') d")).rows[0].d; await c.query("commit");
    check(!d.msgs.some((m) => /Gizli/.test(m.body)) && d.msgs.some((m) => /Əlinin/.test(m.body)), "Web Push: the same: " + JSON.stringify(d.msgs.map((m) => m.body)));
    const rt = (await c.query("select has_function_privilege('authenticated','private.ruqya_readers_of(uuid)','execute') a")).rows[0];
    check(!rt.a, "nobody calls the rule directly");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
