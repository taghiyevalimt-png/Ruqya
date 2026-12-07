// 07.12 (owner): the WhatsApp bot is not wanted — removed completely. sql/2026-12-drop-bot.sql drops its tables
// (made 05.12, file sql/2026-12-bot-tables.sql); the account «Claude Agent» (staff) stays — it is used by computer use.
// On a copy of the database: the tables as they were live, the drop (twice), nothing else touched, the rollback.
const fs = require("fs"), path = require("path");
const { start } = require("../localpg"), { build, as, U } = require("../dbcopy"), { check } = require("../lib");
const SQL = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "sql", f), "utf8");
const bots = async (c) => (await c.query("select count(*)::int n from information_schema.tables where table_schema = 'public' and table_name like 'bot\\_%'")).rows[0].n;
module.exports = async () => {
  const pg = await start(54397); let c;
  try {
    c = await build(pg, "dropbot");
    await c.query(SQL("2026-12-bot-tables.sql"));
    await c.query("insert into public.bot_settings(id, value) values ('BOT_ADMIN_TOKEN', 'x') on conflict do nothing");
    const before = (await c.query("select (select count(*) from public.staff)::int s, (select count(*) from public.appts)::int a")).rows[0];
    check((await bots(c)) === 3, "the bot's three tables exist as on the live database");
    await c.query(SQL("2026-12-drop-bot.sql")); await c.query(SQL("2026-12-drop-bot.sql"));
    check((await bots(c)) === 0, "the drop removes them (and runs twice without error)");
    const after = (await c.query("select (select count(*) from public.staff)::int s, (select count(*) from public.appts)::int a")).rows[0];
    check(JSON.stringify(after) === JSON.stringify(before), "staff and bookings are untouched: " + JSON.stringify([before, after]));
    const r = await as(c, "agentA", "select count(*)::int n from public.appts");
    check(r.ok, "the app still reads its bookings: " + JSON.stringify(r));
    await c.query(SQL("rollback-2026-12-drop-bot.sql"));
    check((await bots(c)) === 3, "the rollback brings the tables back");
    const en = (await c.query("select value from public.bot_settings where id = 'enabled'")).rows[0];
    check(en && en.value === "false", "after the rollback the bot is off");
    const g = await as(c, "agentA", "select count(*)::int n from public.bot_settings");
    check(!g.ok || g.rows[0].n === 0, "after the rollback: admins only again");
    await c.query(SQL("2026-12-drop-bot.sql"));
  } finally { if (c) await c.end(); await pg.stop(); }
};
