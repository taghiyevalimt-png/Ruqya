// Owner 28.11 (sql/2026-11-reg-chat.sql): «Qeydiyyat» (registrations: only the mobile number). Rights checked for every
// role, then the rollback. 29.11 (sql/2026-11-drop-chat.sql): «Mesajlar» (the chat of 28.11) is removed from the
// database — the table, its helpers and the setting are gone; its rollback brings the empty table back.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U, upTo } = require("../dbcopy"), { check } = require("../lib");
module.exports = async () => {
  const pg = await start(54385); let c;
  try {
    c = await build(pg, "regchat", { after: upTo("2026-12-report-no-kassa.sql") });   /* 08.12: the copy before the notifications were dropped */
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
    // ---------- 29.11: the chat is gone ----------
    r = await c.query("select to_regclass('public.chat_messages') t, to_regprocedure('public.ruqya_notify_msg(boolean,text)') f, to_regprocedure('private.ruqya_msg_text(uuid,text)') g, to_regprocedure('private.ruqya_chat_user(uuid)') h, to_regprocedure('public.ruqya_chat_guard()') k, (select count(*)::int from information_schema.columns where table_name = 'notify_prefs' and column_name in ('on_msg', 'quiet_msg')) cols");
    check(!r.rows[0].t && !r.rows[0].f && !r.rows[0].g && !r.rows[0].h && !r.rows[0].k && r.rows[0].cols === 0, "no chat table, helpers or message setting: " + JSON.stringify(r.rows[0]));
    r = await as(c, "spec", "select public.ruqya_notify_get() j"); check(r.ok && !("on_msg" in r.rows[0].j), "the notification settings read without messages: " + JSON.stringify(r.ok ? r.rows[0].j : r.error));
    await c.query("insert into public.notify_devices (token, user_id) values ('c9000000-0000-4000-8000-000000000001', $1) on conflict do nothing", [U.spec]);
    r = await c.query("select public.ruqya_notify_poll('c9000000-0000-4000-8000-000000000001') j"); check(r.rows[0].j && r.rows[0].j.on_new === false && Array.isArray(r.rows[0].j.news), "the phone check works and asks for nothing without notices: " + JSON.stringify(r.rows[0].j));
    await c.query("insert into private.notify_cfg (id, cron_secret, vapid_public, vapid_private) values (1, 'sekret', 'p', 'q') on conflict (id) do update set cron_secret = 'sekret'");
    r = await c.query("select public.ruqya_notify_due('sekret') j"); check(Array.isArray(r.rows[0].j.msgs), "the push sender works without the chat");
    r = await as(c, "admin2", "select public.ruqya_notify_due('sekret')"); check(!r.ok, "nobody but the server calls the sender");
    // the rollback of the removal brings the empty table back; removing again works
    await c.query(fs.readFileSync(path.join(__dirname, "..", "..", "sql", "rollback-2026-11-drop-chat.sql"), "utf8"));
    r = await c.query("select to_regclass('public.chat_messages') t, (select count(*)::int from information_schema.columns where table_name = 'notify_prefs' and column_name = 'on_msg') c");
    check(!!r.rows[0].t && r.rows[0].c === 1, "rollback of the removal: the (empty) chat table and the setting again");
    r = await as(c, "agentA", "insert into public.chat_messages (recipient, body) values ('" + U.spec + "', 'Salam') returning sender::text"); check(r.ok && r.rows[0].sender === U.agentA, "…and it works with its rules: " + (r.error || ""));
    await c.query(fs.readFileSync(path.join(__dirname, "..", "..", "sql", "2026-11-drop-chat.sql"), "utf8"));
    r = await c.query("select to_regclass('public.chat_messages') t"); check(!r.rows[0].t, "removed again");
    // ---------- rollback ----------
    await c.query(fs.readFileSync(path.join(__dirname, "..", "..", "sql", "rollback-2026-11-reg-chat.sql"), "utf8"));
    r = await c.query("select to_regclass('public.registrations') a, to_regclass('public.chat_messages') b, (select count(*)::int from information_schema.columns where table_name = 'notify_prefs' and column_name = 'on_msg') c");
    check(!r.rows[0].a && !r.rows[0].b && r.rows[0].c === 0, "rollback of 28.11 removes the registrations (and there is no chat)");
    r = await c.query("select public.ruqya_notify_poll('c9000000-0000-4000-8000-000000000001') j"); check(r.rows[0].j && !("gone" in r.rows[0].j), "after the rollback the old notification check still works");
  } finally { if (c) await c.end().catch(() => {}); await pg.stop(); }
};
