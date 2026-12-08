// Owner 28.11 (sql/2026-11-instant-notify.sql): «уведомления … даже когда приложение полностью закрыто … сразу …
// всем устройствам», and quiet notices. 29.11: no chat any more — a new booking for a specialist who asked for it
// wakes the delivery in the same moment: each Android device of the person gets a broadcast on its own channel
// «ntf:<token>», browsers get Web Push at once.
// realtime.send and net.http_post are stood in for by logging copies (the database copy has neither).
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U, upTo } = require("../dbcopy"), { check } = require("../lib");
// like dbcopy's as(), but kept (the broadcasts are read afterwards)
async function asKeep(c, who, sql) {
  await c.query("begin");
  try {
    if (who === "anon") { await c.query("set local role anon"); await c.query("select set_config('request.jwt.claims', '{\"role\":\"anon\"}', true)"); }
    else { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]); }
    const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows };
  } catch (e) { await c.query("rollback"); return { ok: false, error: e.message, code: e.code }; }
}
module.exports = async () => {
  const pg = await start(54386); let c;
  try {
    c = await build(pg, "instant", { after: upTo("2026-12-report-no-kassa.sql") });   /* 08.12: the copy before the notifications were dropped */
    await c.query(`create schema if not exists realtime; create schema if not exists net;
      create table public.t_rt (topic text, ev text, payload jsonb, priv boolean); create table public.t_net (url text, headers jsonb);
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as $$ insert into public.t_rt values (topic, event, payload, private) $$;
      create or replace function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into public.t_net values (url, headers) returning 1::bigint $$;`);
    await c.query("insert into private.notify_cfg (id, cron_secret, vapid_public, vapid_private) values (1, 'sekret', 'p', 'q') on conflict (id) do update set cron_secret = 'sekret'");
    // the specialist has two Android phones and one browser
    await c.query("insert into public.notify_devices (token, user_id) values ('d9000000-0000-4000-8000-000000000001', $1), ('d9000000-0000-4000-8000-000000000002', $1)", [U.spec]);
    await c.query("insert into public.push_subs (endpoint, user_id, p256dh, auth) values ('https://push.example/s1', $1, repeat('a', 87), repeat('b', 22))", [U.spec]);
    r = await asKeep(c, "spec", "select public.ruqya_notify_set(null, true, 'az'), public.ruqya_notify_quiet('new', false)"); check(r.ok, "new bookings on: " + (r.error || ""));
    const rid = (await c.query("select r from private.ruqya_readers_of($1) r limit 1", [U.spec])).rows[0];
    check(!!rid, "the specialist has a column in the copy");
    let hr = 9;   // each booking an hour later (two at the same time are refused)
    const book = (name) => asKeep(c, "agentA", "insert into public.appts (reader_id, date, time, duration, name, phone, price, share, service, place) values ('" + rid.r + "', (now() at time zone 'Asia/Baku')::date + 1, '" + String(hr++).padStart(2, "0") + ":00', 60, '" + name + "', '0501112233', 0, 0, 'Ruqya', 'ofis') returning id::text");
    hr = 16; r = await book("Yeni Pasiyent"); check(r.ok, "agent books: " + (r.error || ""));
    const aid = r.rows[0].id;
    let q = await c.query("select topic, payload, priv from public.t_rt order by topic");
    check(q.rows.length === 2 && q.rows[0].topic === "ntf:d9000000-0000-4000-8000-000000000001" && q.rows[1].topic === "ntf:d9000000-0000-4000-8000-000000000002" && q.rows.every((x) => /16:00/.test(x.payload.text) && x.payload.id === aid && x.payload.quiet === false && x.priv === false),
      "at once: a broadcast to EACH Android phone of the person: " + JSON.stringify(q.rows));
    q = await c.query("select url, headers from public.t_net");
    check(q.rows.length === 1 && /\/functions\/v1\/notify$/.test(q.rows[0].url) && q.rows[0].headers["x-ruqya-cron"] === "sekret", "at once: the Web Push sender is called: " + JSON.stringify(q.rows));
    r = await c.query("select public.ruqya_notify_due('sekret') j"); let j = r.rows[0].j;
    check(j.msgs.length === 1 && /16:00/.test(j.msgs[0].body) && j.msgs[0].silent === false && j.msgs[0].endpoint === "https://push.example/s1", "Web Push takes it now: " + JSON.stringify(j.msgs));
    // quiet
    r = await asKeep(c, "spec", "select public.ruqya_notify_quiet('new', true)"); check(r.ok, "quiet new-booking notices chosen: " + (r.error || ""));
    r = await as(c, "spec", "select public.ruqya_notify_get() j"); check(r.ok && r.rows[0].j.quiet_new === true && r.rows[0].j.on_new === true && !("on_msg" in r.rows[0].j), "the setting reads back (on, quiet): " + JSON.stringify(r.ok ? r.rows[0].j : r.error));
    await c.query("delete from public.t_rt");
    r = await book("Sakit Pasiyent"); check(r.ok, "another booking: " + (r.error || ""));
    q = await c.query("select payload from public.t_rt"); check(q.rows.length === 2 && q.rows.every((x) => x.payload.quiet === true), "quiet goes to the phones: " + JSON.stringify(q.rows));
    r = await c.query("select public.ruqya_notify_due('sekret') j"); j = r.rows[0].j; check(j.msgs.length === 1 && j.msgs[0].silent === true, "…and to Web Push (silent): " + JSON.stringify(j.msgs));
    // the specialist's own booking, a cancelled one, one in the past: no notice
    await c.query("delete from public.t_rt");
    r = await asKeep(c, "spec", "insert into public.appts (reader_id, date, time, duration, name, phone, price, share, service, place) values ('" + rid.r + "', (now() at time zone 'Asia/Baku')::date + 2, '10:00', 60, 'Özüm', '0501112244', 0, 0, 'Ruqya', 'ofis')");
    q = await c.query("select count(*)::int n from public.t_rt"); check(q.rows[0].n === 0, "one's own booking: no notice");
    // off: nothing
    r = await asKeep(c, "spec", "select public.ruqya_notify_set(null, false, 'az')"); await c.query("delete from public.t_rt; delete from public.t_net");
    r = await book("Bağlı Pasiyent"); check(r.ok, "a booking while off: " + (r.error || ""));
    q = await c.query("select (select count(*)::int from public.t_rt) a, (select count(*)::int from public.t_net) b"); check(q.rows[0].a === 0 && q.rows[0].b === 0, "turned off: no broadcast, no push");
    // a broken Realtime never stops a booking
    r = await asKeep(c, "spec", "select public.ruqya_notify_set(null, true, 'az')");
    await c.query("create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as $$ begin raise exception 'down'; end $$");
    r = await book("Yenə Pasiyent"); check(r.ok, "Realtime down: the booking is still written: " + (r.error || ""));
    // rights
    r = await as(c, "anon", "select public.ruqya_notify_quiet('msg', true)"); check(!r.ok, "no sign-in: refused");
    r = await as(c, "spec", "select public.ruqya_notify_quiet('msg', true)"); check(!r.ok, "«msg» (the removed chat) refused");
    r = await as(c, "spec", "select private.ruqya_notify_kick('" + U.spec + "', gen_random_uuid(), 'x', false)"); check(!r.ok, "nobody calls the kick directly");
    // rollback (in order: the chat removal first, as the older functions read the chat table)
    await c.query(fs.readFileSync(path.join(__dirname, "..", "..", "sql", "rollback-2026-11-drop-chat.sql"), "utf8"));
    await c.query(fs.readFileSync(path.join(__dirname, "..", "..", "sql", "rollback-2026-11-instant-notify.sql"), "utf8"));
    r = await c.query("select (select count(*)::int from pg_trigger where tgname = 'ruqya_zkick') t, (select count(*)::int from information_schema.columns where table_name = 'notify_prefs' and column_name like 'quiet%') q, to_regprocedure('public.ruqya_notify_quiet(text,boolean)') f");
    check(r.rows[0].t === 0 && r.rows[0].q === 0 && !r.rows[0].f, "rollback removes the kick and the quiet setting: " + JSON.stringify(r.rows[0]));
    r = await as(c, "spec", "select public.ruqya_notify_get() j"); check(r.ok && r.rows[0].j.on_msg === true, "after the rollback the settings still read");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
