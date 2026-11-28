// Owner 28.11 (sql/2026-11-reg-chat.sql): «Qeydiyyat» (registrations: only the mobile number) and «Mesajlar» (messages
// between the users), with message notifications on by default. Rights checked for every role, then the rollback.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U } = require("../dbcopy"), { check } = require("../lib");
module.exports = async () => {
  const pg = await start(54385); let c;
  try {
    c = await build(pg, "regchat");
    // ---------- registrations ----------
    const insR = (ph) => "insert into public.registrations (phone) values ('" + ph + "') returning created_by::text, pkey";
    let r = await as(c, "agentA", insR("050 123 45 67"));
    check(r.ok && r.rows[0].created_by === U.agentA && r.rows[0].pkey === "501234567", "an agent writes a number; it is hers; the key is the last 9 digits: " + JSON.stringify(r.ok ? r.rows : r.error));
    r = await as(c, "agentA", "insert into public.registrations (phone, created_by) values ('050 123 45 68', '" + U.agentB + "') returning created_by::text");
    check(!r.ok || r.rows[0].created_by === U.agentA, "cannot write it in another's name");
    for (const who of ["spec", "owner", "admin2", "agentB"]) { r = await as(c, who, insR("055 222 33 44")); check(r.ok, who + " can write a registration: " + (r.error || "")); }
    r = await as(c, "pending", insR("055 222 33 45")); check(!r.ok, "a person without a role cannot");
    r = await as(c, "anon", insR("055 222 33 46")); check(!r.ok, "no sign-in: refused");
    r = await as(c, "agentA", insR("12345")); check(!r.ok, "not a phone number (too short): refused");
    r = await as(c, "agentA", insR("abc")); check(!r.ok, "letters: refused");
    // stored rows (as the server would hold them)
    await c.query("insert into public.registrations (id, phone, created_by, created_at) values ('a9000000-0000-4000-8000-000000000001', '+994 50 123 45 67', $1, now()), ('a9000000-0000-4000-8000-000000000002', '0702223344', $2, now() - interval '2 days')", [U.agentA, U.agentB]);
    r = await as(c, "agentB", insR("050-123-45-67")); check(!r.ok && r.code === "23505", "the same number again (other writing): refused as a duplicate: " + (r.error || ""));
    for (const who of ["owner", "agentA", "agentB", "spec"]) { r = await as(c, who, "select count(*)::int n from public.registrations"); check(r.ok && r.rows[0].n === 2, who + " sees all registrations: " + (r.ok ? r.rows[0].n : r.error)); }
    r = await as(c, "pending", "select count(*)::int n from public.registrations"); check(!r.ok || r.rows[0].n === 0, "a person without a role sees none");
    r = await as(c, "anon", "select count(*)::int n from public.registrations"); check(!r.ok || r.rows[0].n === 0, "no sign-in: none");
    r = await as(c, "agentB", "delete from public.registrations where id = 'a9000000-0000-4000-8000-000000000001'"); check(r.ok && r.rowCount === 0, "another's entry cannot be deleted");
    r = await as(c, "agentA", "delete from public.registrations where id = 'a9000000-0000-4000-8000-000000000001'"); check(r.ok && r.rowCount === 1, "her own entry of today can be taken back");
    r = await as(c, "agentB", "delete from public.registrations where id = 'a9000000-0000-4000-8000-000000000002'"); check(r.ok && r.rowCount === 0, "her own entry older than a day cannot");
    r = await as(c, "admin2", "delete from public.registrations where id = 'a9000000-0000-4000-8000-000000000002'"); check(r.ok && r.rowCount === 1, "an admin can delete any");
    r = await as(c, "agentA", "update public.registrations set phone = '0509999999' where id = 'a9000000-0000-4000-8000-000000000001'"); check(!r.ok || r.rowCount === 0, "no changes of an entry");
    // ---------- messages ----------
    const send = (to, body) => "insert into public.chat_messages (recipient, body) values ('" + U[to] + "', '" + body + "') returning sender::text, read_at";
    r = await as(c, "agentA", send("spec", "Salam")); check(r.ok && r.rows[0].sender === U.agentA && r.rows[0].read_at === null, "an agent writes to a specialist, as herself: " + JSON.stringify(r.ok ? r.rows : r.error));
    r = await as(c, "agentA", "insert into public.chat_messages (sender, recipient, body) values ('" + U.agentB + "', '" + U.spec + "', 'x') returning sender::text");
    check(!r.ok || r.rows[0].sender === U.agentA, "cannot write in another's name");
    r = await as(c, "agentA", send("pending", "x")); check(!r.ok, "not to a person without a role");
    r = await as(c, "agentA", send("agentA", "x")); check(!r.ok, "not to herself");
    r = await as(c, "agentA", send("spec", "   ")); check(!r.ok, "not an empty message");
    r = await as(c, "pending", send("agentA", "x")); check(!r.ok, "a person without a role cannot write");
    r = await as(c, "anon", send("agentA", "x")); check(!r.ok, "no sign-in: refused");
    r = await as(c, "agentA", "insert into public.chat_messages (recipient, body, read_at) values ('" + U.spec + "', 'x', now()) returning read_at");
    check(!r.ok || r.rows[0].read_at === null, "a new message is never «read» already");
    r = await as(c, "owner", send("spec", "Admin yazır")); check(r.ok, "the main admin writes too");
    // stored talk: agentA → spec (2), spec → agentA (1), agentB → admin2 (1)
    await c.query("insert into public.chat_messages (id, sender, recipient, body, created_at) values " +
      "('b9000000-0000-4000-8000-000000000001', $1, $2, 'Bir', now() - interval '3 minutes'), ('b9000000-0000-4000-8000-000000000002', $1, $2, 'İki', now() - interval '2 minutes'), " +
      "('b9000000-0000-4000-8000-000000000003', $2, $1, 'Cavab', now() - interval '1 minute'), ('b9000000-0000-4000-8000-000000000004', $3, $4, 'Gizli', now())", [U.agentA, U.spec, U.agentB, U.admin2]);
    const mine = "select body from public.chat_messages order by created_at";
    r = await as(c, "agentA", mine); check(r.ok && r.rows.map((x) => x.body).join() === "Bir,İki,Cavab", "agentA reads only her talk: " + JSON.stringify(r.ok ? r.rows : r.error));
    r = await as(c, "spec", mine); check(r.ok && r.rows.map((x) => x.body).join() === "Bir,İki,Cavab", "the specialist reads the same talk");
    r = await as(c, "admin2", mine); check(r.ok && r.rows.map((x) => x.body).join() === "Gizli", "an admin reads only his own messages, not the others' talks");
    r = await as(c, "owner", mine); check(r.ok && r.rows.length === 0, "the main admin does not read others' talks either");
    r = await as(c, "pending", mine); check(!r.ok || r.rows.length === 0, "a person without a role: nothing");
    r = await as(c, "anon", mine); check(!r.ok || r.rows.length === 0, "no sign-in: nothing");
    // read marks
    r = await as(c, "agentA", "update public.chat_messages set read_at = now() where id = 'b9000000-0000-4000-8000-000000000001'"); check(r.ok && r.rowCount === 0, "the sender cannot mark it read");
    r = await as(c, "spec", "update public.chat_messages set read_at = now() where recipient = '" + U.spec + "' and read_at is null returning read_at");
    check(r.ok && r.rowCount === 2 && r.rows.every((x) => x.read_at), "the receiver marks them read: " + (r.ok ? r.rowCount : r.error));
    r = await as(c, "spec", "update public.chat_messages set body = 'dəyişdi' where id = 'b9000000-0000-4000-8000-000000000001'"); check(!r.ok, "the text cannot be changed");
    r = await as(c, "spec", "update public.chat_messages set read_at = null where id = 'b9000000-0000-4000-8000-000000000001' returning read_at");
    check(r.ok, "un-reading is not an error…");
    r = await as(c, "agentA", "delete from public.chat_messages"); check(!r.ok || r.rowCount === 0, "messages cannot be deleted");
    // 30 a minute at most
    r = await as(c, "agentB", "do $$ begin for i in 1..31 loop insert into public.chat_messages (recipient, body) values ('" + U.agentA + "', 'm' || i); end loop; end $$");
    check(!r.ok && r.code === "54000", "the 31st message in a minute is refused: " + (r.error || "ok?!"));
    // ---------- notifications ----------
    r = await as(c, "spec", "select public.ruqya_notify_get() j"); check(r.ok && r.rows[0].j.on_msg === true, "message notices are on by default (no settings row): " + JSON.stringify(r.ok ? r.rows[0].j : r.error));
    await c.query("insert into public.notify_devices (token, user_id) values ('c9000000-0000-4000-8000-000000000001', $1)", [U.spec]);
    r = await c.query("select public.ruqya_notify_poll('c9000000-0000-4000-8000-000000000001') j"); let j = r.rows[0].j;
    check(j.on_new === true && j.news.some((x) => /^Agent A: Bir$/.test(x.text)) && j.news.some((x) => /İki/.test(x.text)) && !j.news.some((x) => /Gizli|Cavab/.test(x.text)), "the Android phone gets «Agent A: …» for the unread messages, only his: " + JSON.stringify(j));
    await c.query("update public.chat_messages set read_at = now() where recipient = $1", [U.spec]);
    r = await c.query("select public.ruqya_notify_poll('c9000000-0000-4000-8000-000000000001') j"); j = r.rows[0].j;
    check(!j.news.length, "read messages: no notice");
    r = await as(c, "spec", "select public.ruqya_notify_msg(false, 'az')"); check(r.ok, "turning message notices off: " + (r.error || ""));
    await c.query("insert into public.notify_prefs (user_id, on_msg) values ($1, false) on conflict (user_id) do update set on_msg = false", [U.agentA]);
    await c.query("insert into public.notify_devices (token, user_id) values ('c9000000-0000-4000-8000-000000000002', $1)", [U.agentA]);
    await c.query("update public.chat_messages set read_at = null where recipient = $1", [U.agentA]);
    r = await c.query("select public.ruqya_notify_poll('c9000000-0000-4000-8000-000000000002') j"); j = r.rows[0].j;
    check(!j.news.length && j.on_new === false, "turned off: no message notices, the phone may stop checking: " + JSON.stringify(j));
    // Web Push: a message unread for 15 s goes out once
    await c.query("insert into private.notify_cfg (id, cron_secret, vapid_public, vapid_private) values (1, 'sekret', 'p', 'q') on conflict (id) do update set cron_secret = 'sekret'");
    await c.query("insert into public.push_subs (endpoint, user_id, p256dh, auth) values ('https://push.example/1', $1, repeat('a', 87), repeat('b', 22))", [U.admin2]);
    await c.query("set session_replication_role = replica"); await c.query("update public.chat_messages set created_at = now() - interval '20 seconds' where recipient = $1", [U.admin2]); await c.query("set session_replication_role = origin");   // the guard keeps created_at; the test moves it past the 15 s
    r = await c.query("select public.ruqya_notify_due('sekret') j"); j = r.rows[0].j;
    check(j.msgs.length === 1 && j.msgs[0].body === "Agent B: Gizli" && /^m:/.test(j.msgs[0].tag), "Web Push: «Agent B: Gizli» to the admin: " + JSON.stringify(j.msgs));
    r = await c.query("select public.ruqya_notify_due('sekret') j"); check(r.rows[0].j.msgs.length === 0, "…only once");
    r = await as(c, "admin2", "select public.ruqya_notify_due('sekret')"); check(!r.ok, "nobody but the server calls the sender");
    // ---------- rollback ----------
    await c.query(fs.readFileSync(path.join(__dirname, "..", "..", "sql", "rollback-2026-11-reg-chat.sql"), "utf8"));
    r = await c.query("select to_regclass('public.registrations') a, to_regclass('public.chat_messages') b, (select count(*)::int from information_schema.columns where table_name = 'notify_prefs' and column_name = 'on_msg') c");
    check(!r.rows[0].a && !r.rows[0].b && r.rows[0].c === 0, "rollback removes both tables and the setting");
    r = await c.query("select public.ruqya_notify_poll('c9000000-0000-4000-8000-000000000001') j"); check(r.rows[0].j && !("gone" in r.rows[0].j), "after the rollback the old notification check still works");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
