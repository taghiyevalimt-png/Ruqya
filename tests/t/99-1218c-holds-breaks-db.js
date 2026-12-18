// 18.12 (round 6, reserves): the server side of «Rezerv» on a copy of the database.
// 1) a standing reserve takes its time: another agent cannot book over it;
// 2) race: a run-out reserve turned into a booking by agent A while agent B books the same time — the advisory lock
//    of ruqya_no_overlap lets only one of them in (the other waits, then is refused);
// 3) the end of a reserve at the minute boundary: hold_until = now() is already free (the app's holdLive uses the
//    same «>» rule);
// 4) «Rezervi ləğv et» from a phone whose clock runs ahead of the server by less than the 90 s the app ignores: a
//    hold_until a few seconds in the server's FUTURE is taken as a new (live) end, so the time stays blocked
//    («Bu saat artiq tutulub» to whoever books it next) — the reason the app now sends an end 2 minutes back;
//    a release in the past frees the time at once and stays a reserve (no «Ləğv»).
const { start } = require("../localpg"), { build, U } = require("../dbcopy"), { check } = require("../lib");
async function as(c, who, sql) {
  await c.query("begin");
  try { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], role: "authenticated", aud: "authenticated" })]);
    const r = await c.query(sql); await c.query("commit"); return { ok: true, rows: r.rows };
  } catch (e) { await c.query("rollback").catch(() => {}); return { ok: false, error: e.message }; } }
module.exports = async () => {
  const pg = await start(54396); let c, c2;
  try {
    c = await build(pg, "c4holds");
    c2 = await pg.conn("c4holds");
    const rid = (await c.query("select id from public.readers where name = 'Əli'")).rows[0].id;
    const ins = (who, name, d, t, st, hu) => as(c, who, "insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration" + (hu ? ", hold_until" : "") + ") values ('" + rid + "', current_date + " + d + ", '" + t + "', '" + name + "', '050 555 44 " + String(Math.floor(Math.random() * 90) + 10) + "', 0, 0, '" + st + "', 60" + (hu ? ", " + hu : "") + ") returning id");
    // 1)
    const h = await ins("agentA", "Hold One", 10, "10:00", "hold", "now() + interval '3 days'");
    check(h.ok, "a reserve is written: " + (h.error || ""));
    const b1 = await ins("agentB", "Over Hold", 10, "10:30", "wait");
    check(!b1.ok && /tutulub/.test(b1.error), "1) a standing reserve blocks the time: " + (b1.error || "saved!"));
    // 2) race on a run-out reserve
    await c.query("update public.appts set hold_until = now() - interval '1 minute' where id = $1", [h.rows[0].id]);
    await c.query("begin"); await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.agentA, role: "authenticated", aud: "authenticated" })]);
    await c.query("update public.appts set status = 'wait' where id = $1", [h.rows[0].id]);   // A converts, not committed yet
    let done = false;
    const p2 = as(c2, "agentB", "insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration) values ('" + rid + "', current_date + 10, '10:30', 'Racer', '050 555 33 22', 0, 0, 'wait', 60) returning id").then((r) => { done = true; return r; });
    await new Promise((r) => setTimeout(r, 600));
    check(!done, "2) agent B waits for A (advisory lock on specialist + day)");
    await c.query("commit");
    const r2 = await p2;
    check(!r2.ok && /tutulub/.test(r2.error), "2) after A's commit B is refused: " + (r2.error || "saved!"));
    const bk = (await c.query("select status, booked_at from public.appts where id = $1", [h.rows[0].id])).rows[0];
    check(bk.status === "wait" && bk.booked_at, "2) the converted reserve is a booking with booked_at: " + JSON.stringify(bk));
    // 3) the boundary: a reserve that ends exactly now takes nothing
    const h3 = await ins("agentA", "Edge Hold", 12, "14:00", "hold", "now() + interval '3 days'");
    await c.query("begin");
    await c.query("update public.appts set hold_until = now() where id = $1", [h3.rows[0].id]);
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U.agentB, role: "authenticated", aud: "authenticated" })]);
    let e3 = null;
    try { await c.query("insert into public.appts (reader_id, date, time, name, phone, price, share, status, duration) values ('" + rid + "', current_date + 12, '14:00', 'Edge Next', '050 555 11 00', 0, 0, 'wait', 60)"); } catch (e) { e3 = e.message; }
    await c.query("rollback");
    check(!e3, "3) hold_until = now(): the time is free (same rule as the app's holdLive «>»): " + (e3 || ""));
    // 4) release from a phone ahead of the server
    const h4 = await ins("agentA", "Ahead Hold", 14, "11:00", "hold", "now() + interval '3 days'");
    const rel1 = await as(c, "agentA", "update public.appts set hold_until = now() + interval '60 seconds' where id = '" + h4.rows[0].id + "' returning hold_until > now() live");
    check(rel1.ok && rel1.rows[0].live, "4) a «release» 60 s in the server's future is taken as a new end — the reserve stays live (why the app sends −2 min)");
    const b4 = await ins("agentB", "After Ahead", 14, "11:00", "wait");
    check(!b4.ok, "4) …and the time is still blocked for the next booking: " + (b4.error || "saved!"));
    const rel2 = await as(c, "agentA", "update public.appts set hold_until = now() - interval '2 minutes' where id = '" + h4.rows[0].id + "' returning status");
    check(rel2.ok && rel2.rows[0].status === "hold", "4) a release 2 minutes back is accepted and stays a reserve: " + (rel2.error || ""));
    const b5 = await ins("agentB", "After Release", 14, "11:00", "wait");
    check(b5.ok, "4) after it the time is free at once: " + (b5.error || ""));
  } finally { if (c2) await c2.end().catch(() => {}); if (c) await c.end().catch(() => {}); await pg.stop(); }
};
