// 29.12: what the app takes as a real number the server never refuses — asked of the real SQL rule and its trigger, on every way of
// writing: «99 422 35 13 (2 uşaq)» was taken by the form, shown in the calendar and then refused by the server.
// Made-up numbers only. The mock's copy of the rule (tests/lib.js) is compared too.
const { start } = require("../localpg"), { build, U, R } = require("../dbcopy"), L = require("../lib"), { check } = L, real = require("./99-1228a-phone-real").rule;
let seed = 29; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, pick = (a) => a[rnd(a.length)], D = (n) => { let s = ""; while (n--) s += rnd(10); return s; };
const az = () => pick(["10", "50", "51", "55", "60", "70", "77", "99", "99", "12", "18", "22", "36"]) + (1 + rnd(9)) + D(6);
const wr = (k) => { const a = k.slice(0, 2), g = pick([[k.slice(2, 5), k.slice(5, 7), k.slice(7)].join(pick([" ", "-", ".", "\u00a0", "–"])), k.slice(2)]);
  return pick(["0" + a + " " + g, "0" + a + g, "(0" + a + ") " + g, "+994 " + a + " " + g, "+994" + a + g, "994" + a + g, "00994 " + a + " " + g, "+994 (0)" + a + " " + g, "+994 (0" + a + ")" + g, "0994" + a + g, a + " " + g, a + g, "8 0" + a + " " + g, "\u202a+994 " + a + " " + g + "\u202c"]); };
const other = () => pick(["+7" + (3 + rnd(7)) + D(9), "8 9" + D(9), "+905" + D(9), "905" + D(9), "+9955" + D(8), "+989" + D(9), "00989" + D(9), "+4915" + D(9), "+3805" + D(8), "+3706" + D(7), "+9613" + D(6)]);
const word = () => pick(["uşaq", "yaş", "yoldaşı", "WhatsApp", "анна"]), n1 = () => 1 + rnd(20);
const deco = [(x) => x, (x) => x + " (" + n1() + ")", (x) => x + " (" + n1() + " " + word() + ")", (x) => x + " (" + word() + ")", (x) => x + " " + n1() + " " + word(), (x) => x + " - " + n1() + " " + word(), (x) => n1() + " " + word() + " " + x, (x) => word() + ": " + x,
  (x) => x + " / " + wr(az()), (x) => x + " (0" + az() + ")", (x) => x + " 0" + az(), (x) => x + "-0" + az(), (x) => x + " " + word() + " " + wr(az()), (x) => x + "/" + D(2), (x) => x.replace(/\d/g, (c) => String.fromCharCode(0x660 + +c)), (x) => x.replace(/\d/g, (c) => String.fromCharCode(0x6f0 + +c)) + " 2 uşaq"];
module.exports = async () => {
  const f = real(), xs = ["99 422 35 13 (2 uşaq)", "99 422 35 13 2 uşaq", "99 422 35 13 (2)", "994223513 (2 uşaq)", "99 422 35 13", "050 234 56 78 (055 345 67 89)", "0502345678-0553456789"];
  for (let i = 0; i < 20000; i++) xs.push(pick(deco)(rnd(6) ? wr(az()) : other()));
  const al = "0123456789009945505 +-()./, abə2"; for (let i = 0; i < 60000; i++) { let x = pick(["", "0", "+994", "994", "99 4", "00994", "99 422 35 13"]), n = 5 + rnd(24); while (n--) x += al[rnd(al.length)]; xs.push(x); }
  const pg = await start(54402); let c;
  try {
    c = await build(pg, "v2phone"); const yes = xs.filter((x) => f(x)); check(yes.length > 15000, "too few numbers taken by the app: " + yes.length);
    const rs = (await c.query("select x, private.ruqya_phone_real(x) v from unnest($1::text[]) x", [yes])).rows, no = rs.filter((r) => !r.v).map((r) => r.x);
    check(rs.length === yes.length && !no.length, no.length + " numbers taken by the app are refused by the server: " + JSON.stringify(no.slice(0, 5)));
    const df = (await c.query("select x, private.ruqya_phone_real(x) v from unnest($1::text[]) x", [xs])).rows.filter((r) => r.v !== L.phoneRealSql(r.x)); check(!df.length, "the mock's copy differs from SQL: " + JSON.stringify(df.slice(0, 5)));
    // the same through the trigger: a booking, a reserve, another number in a booking, a reserve made a booking
    const run = async (q, a) => { try { const r = await c.query(q, a); return r.rowCount ? "" : "no row"; } catch (e) { return e.message; } };
    for (let i = 0; i < 60; i++) { const x = yes[(i * 331) % yes.length], id = L.uuid(); await c.query("begin");
      await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U.agentA, role: "authenticated" })]);
      const ins = "insert into public.appts (id, reader_id, date, time, duration, name, phone, price, share, status, note, hold_until) values ($1,$2,current_date + $3::int,'12:00',60,'Yeni',$4,0,0,$5,'',case when $5='hold' then now() + interval '2 days' end)";
      const e1 = await run(ins, [id, R.bos, 40, x, "hold"]) || await run("update public.appts set status='wait' where id=$1", [id]) || await run(ins, [L.uuid(), R.bos, 41, x, "wait"]) || await run("update public.appts set phone='050 234 56 78' where id=$1", [id]) || await run("update public.appts set phone=$2 where id=$1", [id, x]);
      await c.query("rollback"); check(!e1, "«" + x + "»: " + e1); }
    // an old booking with «N» is moved and edited, its number untouched
    const a = "c0000000-0000-4000-8000-000000000003"; await c.query("alter table public.appts disable trigger user"); await c.query("update public.appts set phone='N' where id=$1", [a]); await c.query("alter table public.appts enable trigger user"); await c.query("begin");
    await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U.agentA, role: "authenticated" })]);
    const e2 = await run("update public.appts set reader_id=$2, date=current_date+9, time='15:00', duration=60 where id=$1", [a, R.bos]) || await run("update public.appts set status='cancel' where id=$1", [a]) || await run("update public.appts set status='wait' where id=$1", [a]); await c.query("rollback"); check(!e2, "an old «N» booking moved, cancelled, taken back: " + e2);
  } finally { if (c) await c.end(); const d = await pg.conn("postgres"); await d.query("drop database if exists v2phone"); await d.end(); await pg.stop(); }
};
