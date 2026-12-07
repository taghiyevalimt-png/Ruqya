// 07.12 (deep check): the bot's tables were made on the live database (05.12) with no file in sql/ and no rollback.
// sql/2026-12-bot-tables.sql is that migration, safe to run again. On a copy of the database: run twice; bot_settings
// (it holds the webhook and admin tokens), conversations and messages are read and written by admins only — not by
// agents, specialists or a visitor without an account; the bot starts off; the rollback removes the tables.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
module.exports = async () => {
  const pg = await start(54397); let c;
  try {
    c = await build(pg, "bottables");
    await c.query(SQL("2026-12-bot-tables.sql")); await c.query(SQL("2026-12-bot-tables.sql"));
    await c.query("insert into public.bot_settings(id, value) values ('BOT_ADMIN_TOKEN', 'secret-token') on conflict (id) do update set value = excluded.value");
    await c.query("insert into public.bot_conversations(channel, external_id) values ('test', 'x1')");
    const en = (await c.query("select value from public.bot_settings where id = 'enabled'")).rows[0];
    check(en && en.value === "false", "the bot starts off: " + JSON.stringify(en));
    for (const who of ["agentA", "spec", "anon"]) {
      let r = await as(c, who, "select count(*)::int n from public.bot_settings");
      check(!r.ok || r.rows[0].n === 0, who + " reads no bot settings (tokens): " + JSON.stringify(r));
      r = await as(c, who, "select count(*)::int n from public.bot_conversations");
      check(!r.ok || r.rows[0].n === 0, who + " reads no conversations");
      r = await as(c, who, "insert into public.bot_settings(id, value) values ('enabled', 'true') on conflict (id) do update set value = 'true'");
      check(!r.ok, who + " cannot turn the bot on: " + JSON.stringify(r));
    }
    let r = await as(c, "admin2", "select count(*)::int n from public.bot_settings");
    check(r.ok && r.rows[0].n >= 3, "an admin reads the settings: " + JSON.stringify(r));
    r = await as(c, "admin2", "update public.bot_settings set value = 'true' where id = 'enabled'");
    check(r.ok && r.rowCount === 1, "an admin turns the bot on: " + JSON.stringify(r));
    r = await as(c, "admin2", "insert into public.bot_messages(conv_id, dir, text) select id, 'out', 'x' from public.bot_conversations limit 1");
    check(!r.ok, "nobody writes the bot's messages by hand (only the bot, with the server key)");
    await c.query(SQL("rollback-2026-12-bot-tables.sql"));
    const n = (await c.query("select count(*)::int n from information_schema.tables where table_schema = 'public' and table_name like 'bot\\_%'")).rows[0].n;
    check(n === 0, "rollback removes the tables");
    await c.query(SQL("2026-12-bot-tables.sql"));
  } finally { if (c) await c.end(); await pg.stop(); }
};
