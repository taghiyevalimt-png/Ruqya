// 19.12 (c3, round 8): the fake server of tests/lib.js answers as the real one (PostgREST 12 + the live triggers, row
// rights and column rights). Every UI test runs against the fake: where it was kinder than the real server a test passed
// while the phone failed — so it was with a new specialist: the app's upsert(…price,share…) is refused by the live
// database («permission denied for table readers», a merge upsert reads price/share, which only the database owner may
// read), and the fake took it. The same requests go here to the fake and — with RUQYA_POSTGREST=<postgrest binary> and
// RUQYA_PG_PORT — to a real PostgREST on the copy of tests/dbcopy.js; the answers recorded from PostgREST 12.2.8 on
// 19.12 are the expectations for both.
const path = require("path"), crypto = require("crypto"), net = require("net"), { spawn } = require("child_process");
const L = require("../lib"), { check } = L;
const U = { owner: "bad097d4-5edc-402b-ad59-f633252c35d9", admin2: "a0000000-0000-4000-8000-0000000000a2", agentA: "a0000000-0000-4000-8000-0000000000aa", agentB: "a0000000-0000-4000-8000-0000000000ab", spec: "a0000000-0000-4000-8000-0000000000c1", pending: "a0000000-0000-4000-8000-0000000000d1" };
const RA = "b0000000-0000-4000-8000-000000000001", RI = "b0000000-0000-4000-8000-000000000002", RB = "b0000000-0000-4000-8000-000000000003";
const A = (n) => "c0000000-0000-4000-8000-00000000000" + n, N = (n) => "c1000000-0000-4000-8000-00000000000" + n;
const utcDay = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), day = (n) => new Date(Date.now() + 4 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const TS = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,6})?\+00:00$/;

// the fake's database, as tests/dbcopy.js seeds the copy
function mockDb() {
  const now = new Date().toISOString(), db = L.seed();
  db.staff = [["owner", "Owner", "admin"], ["admin2", "Admin İki", "admin"], ["agentA", "Agent A", "agent"], ["agentB", "Agent B", "agent"], ["spec", "Əli", "specialist"], ["pending", "Gözləyən", null]].map(([k, name, role]) => ({ id: U[k], name, role, want: null, hide_stats: false, created_at: now }));
  db.readers = [[RA, "Əli", "#c9a24a"], [RI, "İlkin", "#4a7fc9"], [RB, "Boş", "#888888"]].map(([id, name, color]) => ({ id, name, price: 150, share: 50, archived: false, created_at: now, color }));
  const ap = (n, r, d, time, name, phone, status, by) => ({ id: A(n), reader_id: r, date: utcDay(d), time, duration: 90, name, phone, price: 130, share: 0, status, note: "", settled: false, created_by: by, created_at: now, service: "Ruqya", updated_at: now, confirmed: false, place: "ofis", follow: 0, hold_until: null, booked_at: null });
  db.appts = [ap(1, RA, 1, "10:00", "Pasiyent B-Əli", "050 000 00 01", "wait", U.agentB), ap(2, RI, 1, "10:00", "Pasiyent B-İlkin", "050 000 00 02", "wait", U.agentB), ap(3, RA, 2, "12:00", "Pasiyent A-Əli", "050 000 00 03", "wait", U.agentA), ap(4, RA, -3, "12:00", "Ləğv B", "050 000 00 04", "cancel", U.agentB)];
  db.breaks = [{ id: "d0000000-0000-4000-8000-000000000001", title: "Namaz", start_time: "13:00", end_time: "13:30", created_at: now, reader_id: null, days: null, date_from: null, date_to: null, skip: null, mday: null }];
  db.stat_edits = [{ id: "a1000000-0000-4000-8000-000000000001", kind: "sales", per: "week", period_start: utcDay(0), agent_id: U.agentB, col: "a", value: 5, updated_by: U.agentB, updated_at: now }];
  db.app_settings = []; db.registrations = []; db.audit_log = [{ id: 1, at: now, uid: U.agentB, tbl: "appts", op: "DELETE", row_id: A(99), old: { name: "Silinmiş" }, new: null }];
  return db;
}
// one request to the fake, without a browser
async function mockClient() {
  const db = mockDb(), ctl = { uid: U.owner, noRules: false }, hs = [];
  await L.attach({ route: async (pat, h) => { hs.push([pat, h]); }, routeWebSocket: async () => {} }, db, ctl);
  const h = hs.find(([pat]) => /supabase\.co/.test(String(pat)))[1];
  return { db, async q(who, method, p, body, prefer, expired) {
    ctl.uid = U[who]; ctl.expired = !!expired;
    const headers = { "content-type": "application/json" }; if (prefer) headers.prefer = prefer;
    const url = "https://ldkhdeehrrajvgrtieal.supabase.co/rest/v1" + p;
    return new Promise((res) => h({ __ctl: null, request: () => ({ url: () => url, method: () => method, headers: () => headers, postData: () => (body === undefined ? null : JSON.stringify(body)) }),
      fulfill: (o) => res({ status: o.status, cr: (o.headers || {})["content-range"] || null, body: o.body ? JSON.parse(o.body) : null }), abort: () => res({ status: 0 }) }));
  } };
}
// the same request to a real PostgREST (optional)
function jwt(sub, exp) { const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), h = b({ alg: "HS256", typ: "JWT" }), p = b({ sub, role: "authenticated", aud: "authenticated", exp: exp || Math.floor(Date.now() / 1000) + 3600 }); return h + "." + p + "." + crypto.createHmac("sha256", realClient.secret).update(h + "." + p).digest("base64url"); }
async function realClient() {
  const { start } = require("../localpg"), { build } = require("../dbcopy");
  const pg = await start(); const c = await build(pg, "mockfid"); await c.query("alter database mockfid set timezone = 'UTC'"); await c.end();
  const port = await new Promise((r) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const x = s.address().port; s.close(() => r(x)); }); });
  const env = { ...process.env, PGRST_DB_URI: "postgres://postgres@127.0.0.1:" + process.env.RUQYA_PG_PORT + "/mockfid", PGRST_DB_SCHEMAS: "public", PGRST_DB_ANON_ROLE: "anon", PGRST_DB_MAX_ROWS: "1000", PGRST_DB_EXTRA_SEARCH_PATH: "public, extensions", PGRST_JWT_SECRET: realClient.secret, PGRST_SERVER_PORT: String(port), PGRST_SERVER_HOST: "127.0.0.1" };
  const child = spawn(process.env.RUQYA_POSTGREST, [], { env, stdio: "ignore" });
  for (let i = 0; i < 100; i++) { try { const r = await fetch("http://127.0.0.1:" + port + "/"); if (r.status < 500) break; } catch (e) {} await new Promise((r) => setTimeout(r, 100)); }
  return { stop: async () => { child.kill(); await pg.stop(); }, async q(who, method, p, body, prefer, expired) {
    const headers = { "content-type": "application/json", authorization: "Bearer " + jwt(U[who], expired ? 1000 : 0) }; if (prefer) headers.prefer = prefer;
    const r = await fetch("http://127.0.0.1:" + port + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), t = await r.text();
    return { status: r.status, cr: r.headers.get("content-range"), body: t ? JSON.parse(t) : null };
  } };
}
realClient.secret = ["mock", "fidelity", "local", "only", "0123456789abcdef"].join("-");   // a throw-away key of the local PostgREST in this test — not a real one

const MERGE = "resolution=merge-duplicates", REP = "return=representation";
const book = (id, extra) => ({ id, reader_id: RI, date: day(5), time: "15:00", name: "X", phone: "050 234 56 78", price: 0, share: 0, status: "wait", ...extra });
// [name, who, method, path, body, prefer, expect(answer, memo, client)]
const err = (status, code, msg) => (a) => a.status === status && a.body && a.body.code === code && (msg instanceof RegExp ? msg.test(a.body.message) : a.body.message === msg);
const CASES = [
  ["agent sees all bookings, in the order asked", "agentA", "GET", "/appts?select=id&order=date.desc,id.asc", undefined, null, (a) => a.status === 200 && a.body.map((x) => x.id).join() === [A(3), A(1), A(2), A(4)].join()],
  ["a specialist sees only his column (count in Content-Range)", "spec", "HEAD", "/appts?select=id", undefined, "count=exact", (a) => a.status === 200 && a.cr === "0-2/3"],
  ["an account without a role sees nothing", "pending", "GET", "/appts?select=id", undefined, null, (a) => a.status === 200 && a.body.length === 0],
  ["readers.price is closed (select=*)", "owner", "GET", "/readers?select=*", undefined, null, err(403, "42501", "permission denied for table readers")],
  ["readers: a merge upsert with price/share is refused (the app's new specialist before 19.12)", "owner", "POST", "/readers?on_conflict=id", { id: "b1000000-0000-4000-8000-000000000001", name: "Yeni", price: 0, share: 0 }, MERGE, err(403, "42501", "permission denied for table readers")],
  ["readers: ignore-duplicates is taken", "owner", "POST", "/readers?on_conflict=id", { id: "b1000000-0000-4000-8000-000000000001", name: "Yeni", price: 0, share: 0 }, "resolution=ignore-duplicates", (a) => a.status === 201],
  ["readers: the same again (a retry) is taken", "owner", "POST", "/readers?on_conflict=id", { id: "b1000000-0000-4000-8000-000000000001", name: "Yeni", price: 0, share: 0 }, "resolution=ignore-duplicates", (a) => a.status === 201],
  ["readers: the same name in other letters case (readers_name_norm)", "owner", "POST", "/readers?on_conflict=id", { id: "b1000000-0000-4000-8000-000000000003", name: "  yeni ", price: 0, share: 0 }, "resolution=ignore-duplicates", err(409, "23505", /readers_name_norm/)],
  ["readers: an agent may not add one", "agentA", "POST", "/readers?on_conflict=id", { id: "b1000000-0000-4000-8000-000000000002", name: "Yeni2", price: 0, share: 0 }, "resolution=ignore-duplicates", err(403, "42501", /row-level security policy for table "readers"/)],
  ["a new booking: created_by / booked_at sent are the server's", "agentA", "POST", "/appts?on_conflict=id", book(N(1), { note: "n1", created_by: U.agentB, created_at: "2020-01-01T00:00:00Z", booked_at: "2020-01-01T00:00:00Z" }), MERGE, (a) => a.status === 201],
  ["… read back", "agentA", "GET", "/appts?id=eq." + N(1) + "&select=created_by,created_at,booked_at,updated_at,note,place,service,duration,confirmed,follow", undefined, null, (a, m) => { const r = a.body[0]; m.c1 = r; return a.status === 200 && r.created_by === U.agentA && r.booked_at === null && r.note === "n1" && r.place === "ofis" && r.service === "Ruqya" && r.duration === 90 && r.follow === 0 && TS.test(r.created_at) && r.created_at > "2026"; }],
  ["a retry of it with other fields: merged, the rest kept", "agentA", "POST", "/appts?on_conflict=id", book(N(1), { name: "X2" }), MERGE, (a) => a.status === 200],
  ["… read back", "agentA", "GET", "/appts?id=eq." + N(1) + "&select=name,created_by,created_at,note,updated_at", undefined, null, (a, m) => { const r = a.body[0]; m.u1 = r.updated_at; return r.name === "X2" && r.note === "n1" && r.created_at === m.c1.created_at && r.created_by === U.agentA; }],
  ["another agent's upsert of it is refused", "agentB", "POST", "/appts?on_conflict=id", book(N(1), { name: "X3" }), MERGE, err(403, "42501", "Yalniz yazan ve admin deyisir")],
  ["a change that changes nothing keeps updated_at (ruqya_z_noop)", "agentA", "PATCH", "/appts?id=eq." + N(1) + "&select=id,updated_at", { name: "X2" }, REP, (a, m) => a.status === 200 && a.body.length === 1 && a.body[0].updated_at === m.u1],
  ["another's booking: its note may not be changed", "agentA", "PATCH", "/appts?id=eq." + A(1) + "&select=id", { note: "zz" }, REP, err(403, "42501", "Yalniz yazan ve admin deyisir")],
  ["… but confirmed may", "agentA", "PATCH", "/appts?id=eq." + A(1) + "&select=id", { confirmed: true }, REP, (a) => a.status === 200 && a.body.length === 1],
  ["… nor deleted", "agentA", "DELETE", "/appts?id=eq." + A(1) + "&select=id", undefined, REP, err(403, "42501", "Yalniz yazan ve admin silir")],
  ["a specialist's change of another column: not there (200, no rows)", "spec", "PATCH", "/appts?id=eq." + A(2) + "&select=id", { note: "zz" }, REP, (a) => a.status === 200 && a.body.length === 0],
  ["… without select: 204", "spec", "PATCH", "/appts?id=eq." + A(2), { note: "zz" }, null, (a) => a.status === 204],
  ["an overlapping booking: 409 Bu saat artiq tutulub", "agentA", "POST", "/appts?on_conflict=id", book(N(2), { time: "15:30" }), MERGE, err(409, "23505", "Bu saat artiq tutulub")],
  ["a reminder on a booking that is not cancelled", "agentA", "PATCH", "/appts?id=eq." + N(1) + "&select=id", { follow: 1 }, REP, err(403, "42501", "Xatirlatma yalniz legv olunana")],
  ["a reserve ending less than 23 h before the session", "agentA", "POST", "/appts?on_conflict=id", book(N(3), { date: day(1), time: "20:00", status: "hold", hold_until: new Date(Date.now() + 20 * 3600e3).toISOString() }), MERGE, err(400, "23514", "Qayda: rezerv muddeti")],
  ["a session before 08:00", "agentA", "POST", "/appts", book(N(4), { date: day(6), time: "07:00" }), null, err(400, "23514", "Qayda: saat")],
  ["a session of 200 minutes", "agentA", "POST", "/appts", book(N(4), { date: day(6), time: "09:00", duration: 200 }), null, err(400, "23514", "Qayda: muddet")],
  ["an unknown service", "agentA", "POST", "/appts", book(N(4), { date: day(6), time: "09:00", service: "Bad" }), null, err(400, "23514", "Qayda: xidmet")],
  ["no name", "agentA", "POST", "/appts", book(N(4), { date: day(6), time: "09:00", name: " " }), null, err(400, "23514", "Qayda: ad bos")],
  ["a number that does not look real", "agentA", "POST", "/appts", book(N(4), { date: day(6), time: "09:00", phone: "0000" }), null, err(400, "23514", "Qayda: telefon nomre")],   // 28.12
  ["no phone", "agentA", "POST", "/appts", book(N(4), { date: day(6), time: "09:00", phone: "" }), null, err(400, "23514", "Qayda: telefon")],
  ["a time written 9:00 (check constraint)", "agentA", "POST", "/appts", book(N(4), { date: day(6), time: "9:00", duration: 60 }), null, err(400, "23514", /ruqya_appts_time/)],
  ["a specialist writing into another column", "spec", "POST", "/appts", book(N(4), { date: day(6), time: "11:00" }), null, err(403, "42501", /row-level security policy for table "appts"/)],
  ["a manual number set to what it is: row untouched, none back (ruqya_skip_noop)", "owner", "PATCH", "/stat_edits?id=eq.a1000000-0000-4000-8000-000000000001&select=id", { value: 5 }, REP, (a) => a.status === 200 && a.body.length === 0],
  ["… set to another number", "owner", "PATCH", "/stat_edits?id=eq.a1000000-0000-4000-8000-000000000001&select=id,updated_at", { value: 6 }, REP, (a) => a.status === 200 && a.body.length === 1 && TS.test(a.body[0].updated_at)],
  ["app_settings: an agent may not write", "agentA", "POST", "/app_settings?on_conflict=id&select=id", { id: "work", value: { r: {} } }, MERGE + "," + REP, err(403, "42501", /row-level security policy for table "app_settings"/)],
  ["app_settings: the admin may, the row comes back", "owner", "POST", "/app_settings?on_conflict=id&select=id", { id: "work", value: { r: {} } }, MERGE + "," + REP, (a) => a.status === 201 && a.body.length === 1 && a.body[0].id === "work"],
  ["a registration", "agentA", "POST", "/registrations", { id: "d1000000-0000-4000-8000-000000000001", phone: "050 123 45 67" }, null, (a) => a.status === 201],
  ["the same number written otherwise", "agentB", "POST", "/registrations", { id: "d1000000-0000-4000-8000-000000000002", phone: "+994 50 123 45 67" }, null, err(409, "23505", /registrations_pkey_u/)],
  ["a registration by an account without a role", "pending", "POST", "/registrations", { id: "d1000000-0000-4000-8000-000000000003", phone: "050 123 45 68" }, null, err(403, "42501", /row-level security policy for table "registrations"/)],
  ["… read back: created_by is the writer", "agentA", "GET", "/registrations?select=id,created_by,created_at", undefined, null, (a) => a.body.length === 1 && a.body[0].created_by === U.agentA && TS.test(a.body[0].created_at)],
  ["breaks of several rows: a key one row lacks is NULL", "owner", "POST", "/breaks?on_conflict=id&columns=%22id%22,%22title%22,%22start_time%22,%22end_time%22,%22days%22", [{ id: "d1100000-0000-4000-8000-000000000001", title: "A", start_time: "12:00", end_time: "12:30", days: [1] }, { id: "d1100000-0000-4000-8000-000000000002", title: "B", start_time: "14:00", end_time: "14:30" }], MERGE, (a) => a.status === 201],
  ["… read back in order", "owner", "GET", "/breaks?select=title,days,reader_id&order=start_time", undefined, null, (a) => a.body.map((x) => x.title).join() === "A,Namaz,B" && JSON.stringify(a.body[0].days) === "[1]" && a.body[2].days === null],
  ["a change of a row that is not there: 200, none", "owner", "PATCH", "/appts?id=eq.c9999999-0000-4000-8000-000000000001&select=id", { note: "x" }, REP, (a) => a.status === 200 && a.body.length === 0],
  ["neq leaves NULL out (SQL)", "owner", "GET", "/appts?select=id&hold_until=neq.2020-01-01T00:00:00Z", undefined, null, (a) => a.status === 200 && a.body.length === 0],
  ["a timestamp compared as a time, not as text", "owner", "GET", "/appts?select=id&id=eq." + N(1) + "&created_at=gt.2026-01-01T00:00:00.000Z", undefined, null, (a) => a.body.length === 1],
  ["ruqya_set_color by an agent", "agentA", "POST", "/rpc/ruqya_set_color", { rid: RA, c: "#112233" }, null, err(403, "42501", "Rengi admin deyisir")],
  ["ruqya_set_color by the admin: 204", "owner", "POST", "/rpc/ruqya_set_color", { rid: RA, c: "#112233" }, null, (a) => a.status === 204],
  ["a function that is not there: 404 PGRST202", "owner", "POST", "/rpc/ruqya_nosuch", {}, null, err(404, "PGRST202", /Could not find the function public\.ruqya_nosuch/)],
  ["an expired token on a table: 401 PGRST301", "owner", "GET", "/appts?select=id", undefined, null, err(401, "PGRST301", "JWT expired"), true],
  ["an expired token on a function: 401", "owner", "POST", "/rpc/ruqya_patient_marks", { min_vip: 5 }, null, err(401, "PGRST301", "JWT expired"), true],
];

async function run(client, label) {
  const memo = {}, bad = [];
  for (const [name, who, m, p, body, prefer, ok, expired] of CASES) {
    const a = await client.q(who, m, p, body, prefer || undefined, expired);
    let pass = false; try { pass = !!ok(a, memo, client); } catch (e) {}
    if (!pass) bad.push(label + ": " + name + " → " + a.status + " " + JSON.stringify(a.body).slice(0, 200));
  }
  return bad;
}
module.exports = async () => {
  const mk = await mockClient(), bad = await run(mk, "fake");
  // the fake's comparison of times (as timestamptz) and numbers
  const C = L.pgCmp, cmpOk = C("2026-12-19T10:32:57.262036+00:00", "2026-12-19T10:32:57.262Z") > 0 && C("2026-12-19T10:32:57.263Z", "2026-12-19T10:32:57.262999Z") > 0 && C("2026-12-19T10:32:57.262Z", "2026-12-19T10:32:57.262999Z") < 0 && C("2026-12-19T10:32:58Z", "2026-12-19T10:32:57.9+00:00") > 0 && C("99", "100") < 0;
  if (!cmpOk) bad.push("fake: times / numbers compared as the database does");
  // the fake's database itself: the upsert kept the row's own columns, the reader of the refused merge was not stored
  const r1 = mk.db.appts.find((x) => x.id === N(1));
  if (!(r1 && r1.note === "n1" && r1.created_by === U.agentA)) bad.push("fake: the merged booking in the database " + JSON.stringify(r1));
  if (mk.db.readers.filter((x) => x.id === "b1000000-0000-4000-8000-000000000001").length !== 1) bad.push("fake: one new reader");
  if (process.env.RUQYA_POSTGREST && process.env.RUQYA_PG_PORT) {
    const rc = await realClient(); try { bad.push(...await run(rc, "PostgREST")); } finally { await rc.stop(); }
  }
  check(!bad.length, "the fake answers as the real server:\n  " + bad.join("\n  "));
  await appChecks();
  await pollChecks();
};
// 3) the server keeps microseconds in updated_at: the check every few minutes asked «updated_at > the newest change»
// with milliseconds only, so the newest row itself came back at every check (traffic, for ever)
async function pollChecks() {
  const s = await L.open(L.AGENT, { db: L.seed(), rt: true, clock: Date.now() });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
    const a = s.db.appts[0]; a.name = "Mikro"; a.updated_at = new Date(Date.now() + 1000).toISOString().replace("Z", "456+00:00");
    s.ctl.rt("UPDATE", "appts", { ...a }, { id: a.id }); await p.waitForTimeout(500);
    s.ctl.log.length = 0;
    for (let i = 0; i < 8; i++) { await p.clock.fastForward(5 * 60000); await p.waitForTimeout(300); }
    const polls = s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts\?.*updated_at=gt\./.test(l)).map((l) => new URL("https://x" + l.slice(4)).searchParams.get("updated_at").slice(3));
    const back = polls.filter((x) => L.pgCmp(a.updated_at, x) > 0).length;
    check(polls.length >= 3, "the check ran: " + polls.length);
    check(back <= 1, "40 quiet minutes: the newest row is not read again at every check (was at each): " + back + " of " + polls.length);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
}
// what the faithful fake showed in the app (old code: both fail)
async function appChecks() {
  const db = L.seed(), d = L.bakuToday(-2), now = new Date().toISOString();
  // two patients whose last visit is the same day; the server sends «Zərif» first (order=date.desc,id)
  const v = (id, name, phone) => ({ id, reader_id: L.R1, date: d, time: id.endsWith("1") ? "10:00" : "14:00", duration: 60, name, phone, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
  db.appts = [v("e0000000-0000-4000-8000-000000000002", "Adil Tie", "050 900 00 02"), v("e0000000-0000-4000-8000-000000000001", "Zərif Tie", "050 900 00 01")];
  const s = await L.open(L.OWNER, { db, clock: L.bakuToday(0) + "T06:00:00Z" });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // 1) a new specialist is stored (the live database refused the merge upsert with price/share: 403)
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400);
    await p.click('[data-act="new-reader"] >> nth=0'); await p.locator("#r-name").waitFor();
    await p.fill("#r-name", "Sınaq Yeni"); await p.click('[data-act="save-reader"]'); await p.waitForTimeout(1500);
    const refused = (s.ctl.refused || []).concat(s.ctl.log.filter((l) => /readers/.test(l) && /^POST/.test(l)));
    check(db.readers.some((r) => r.name === "Sınaq Yeni"), "a new specialist is stored by the server: " + JSON.stringify(db.readers.map((r) => r.name)) + " " + refused.join(" "));
    check(await p.evaluate(() => /Sınaq Yeni/.test(document.getElementById("main").textContent)), "the new specialist stays on the screen");
    // 2) patients with the same last day: by name, whatever order the server sent them in
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
    await p.click('[data-act="p-sec"][data-id="all"]').catch(() => {}); await p.waitForTimeout(500);
    const txt = await p.evaluate(() => document.getElementById("main").textContent);
    check(txt.indexOf("Adil Tie") >= 0 && txt.indexOf("Adil Tie") < txt.indexOf("Zərif Tie"), "same last day: Adil before Zərif (name order, not the load order): " + txt.indexOf("Adil Tie") + " / " + txt.indexOf("Zərif Tie"));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
}
