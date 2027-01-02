// Test harness: serves the repository root on localhost and fakes Supabase (REST + Auth) inside the browser.
// No test ever talks to the real database.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..");
const SB = "https://ldkhdeehrrajvgrtieal.supabase.co";
const OWNER = "bad097d4-5edc-402b-ad59-f633252c35d9";
const AGENT = "11111111-1111-4111-8111-111111111111";
const SPEC = "22222222-2222-4222-8222-222222222222";
const R1 = "aaaaaaaa-0000-4000-8000-000000000001";
const R2 = "aaaaaaaa-0000-4000-8000-000000000002";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".json": "application/json", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".txt": "text/plain" };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split("?")[0]);
      if (p === "/" || p.endsWith("/")) p += "index.html";
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-store", date: new Date().toUTCString() });
      fs.createReadStream(f).pipe(r);
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}

function bakuToday(off = 0) {
  const d = new Date(Date.now() + 4 * 3600e3 + off * 864e5);
  return d.toISOString().slice(0, 10);
}

function uuid() { return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => ((Math.random() * 16) | 0).toString(16)); }

// ---------- in-memory database ----------
// 30.12.2026: the seed's booking stands on the real day. In a test with a page clock of its own that day wandered through the days of
// the test as the calendar went on: one day a year the slot, the number or the counts of «Test Pasiyent» met the test's own and it
// failed with no fault in the app. open() puts an untouched one 60 days after the test's clock, whatever the real day is.
const SEEDED = new WeakMap();
function seedAway(db, clock) {
  const c = +new Date(clock), day = (t) => new Date(t + 4 * 3600e3).toISOString().slice(0, 10);
  if (day(c) === bakuToday()) return;   // the clock stands on the real day: the test means that booking
  (db.appts || []).forEach((a) => { if (SEEDED.get(a) !== JSON.stringify(a)) return; const f = c + 60 * 864e5; a.date = day(f); a.created_at = new Date(f).toISOString(); });
}
function seed() { const db = seed0(); db.appts.forEach((a) => SEEDED.set(a, JSON.stringify(a))); return db; }
function seed0() {
  const t = bakuToday(), now = new Date().toISOString();
  return {
    readers: [
      { id: R1, name: "Əli", archived: false, created_at: "2026-11-01T00:00:00Z", color: "#c9a24a", price: 0, share: 0 },
      { id: R2, name: "İlkin", archived: false, created_at: "2026-11-02T00:00:00Z", color: "#4a7fc9", price: 0, share: 0 },
    ],
    staff: [
      { id: OWNER, name: "Admin", role: "admin", want: null, created_at: now, hide_stats: false },
      { id: AGENT, name: "Nurlana", role: "agent", want: null, created_at: now, hide_stats: false },
      { id: SPEC, name: "Əli", role: "specialist", want: null, created_at: now, hide_stats: false },
    ],
    appts: [
      { id: uuid(), reader_id: R1, date: t, time: "10:00", duration: 90, name: "Test Pasiyent", phone: "050 111 22 33", price: 130, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now },
    ],
    breaks: [], expenses: [], product_sales: [], products: [], product_shares: [], service_shares: [], stat_edits: [], services: [], audit_log: [{ id: 1 }], app_errors: [],
    note_folders: [], notes: [],   // 01.01.2027: «Qeydlər»
    blocked_phones: [],   // 22.12: «Qara siyahı» (delete db.blocked_phones = an older database without it)
    registrations: [],   // 28.11 (sql/2026-11-reg-chat.sql); the chat was removed 29.11
  };
}

// 29.11: or=(a.gt.x,and(b.eq.y,c.eq.z)) as PostgREST (values may be "quoted")
function splitTop(str) { const out = []; let d = 0, q = false, cur = ""; for (const ch of str) { if (ch === '"') q = !q; if (!q && ch === "(") d++; if (!q && ch === ")") d--; if (!q && d === 0 && ch === ",") { out.push(cur); cur = ""; } else cur += ch; } if (cur) out.push(cur); return out; }
function parseCond(t) {
  const g = /^(and|or)\((.*)\)$/s.exec(t);
  if (g) return { group: g[1], items: splitTop(g[2]).map(parseCond) };
  const m = /^([a-z_]+)\.(not\.)?(eq|neq|gt|gte|lt|lte|in|is)\.(.*)$/s.exec(t);
  return m ? { col: m[1], neg: !!m[2], op: m[3], val: m[4].replace(/^"|"$/g, "") } : { bad: t };
}
function parseFilters(url) {
  const out = [];
  for (const [k, v] of url.searchParams) {
    if (k === "or" || k === "and") { out.push({ group: k, items: splitTop(v.replace(/^\(|\)$/g, "")).map(parseCond) }); continue; }
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(k)) continue;
    const m = /^(not\.)?(eq|neq|gt|gte|lt|lte|in|is)\.(.*)$/s.exec(v);
    if (m) out.push({ col: k, neg: !!m[1], op: m[2], val: m[3] });
  }
  return out;
}
// 19.12 (c3, mock fidelity): values are compared as the database does — numbers as numbers (audit_log ids 99 < 100),
// timestamps as instants ("…57.262036+00:00" > "…57.262Z"), the rest as text
const TSRE = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d(:?\d\d)?)$/;
function tsKey(s) { const m = /^(.*?:\d\d)(\.(\d+))?(Z|[+-]\d\d(:?\d\d)?)$/.exec(s.replace(" ", "T")); const z = m[4] === "Z" ? "Z" : m[4].length === 3 ? m[4] + ":00" : m[4]; return Date.parse(m[1] + z) * 1000 + Math.round(+("0." + (m[3] || "0")) * 1e6); }
function cmp(a, b) {
  if (/^-?\d+(\.\d+)?$/.test(a) && /^-?\d+(\.\d+)?$/.test(b)) return Math.sign(+a - +b);
  if (TSRE.test(a) && TSRE.test(b)) { const x = tsKey(a), y = tsKey(b); return x < y ? -1 : x > y ? 1 : 0; }
  return a < b ? -1 : a > b ? 1 : 0;
}
// a timestamp as PostgREST writes one (timestamptz in UTC: microseconds, trailing zeros dropped, «+00:00»)
function pgTs(ms) { const us = String(Math.floor(Math.random() * 1000)).padStart(3, "0"); return new Date(ms == null ? Date.now() : ms).toISOString().replace(/\.(\d{3})Z$/, (q, f) => ("." + f + us).replace(/\.?0+$/, "") + "+00:00"); }
function test(row, f) {
  if (f.group) return f.group === "or" ? f.items.some((g) => test(row, g)) : f.items.every((g) => test(row, g));
  if (f.bad) return false;
  const x = row[f.col] == null ? null : String(row[f.col]);
  let r;
  if (x == null && f.op !== "is") return false;   // SQL: NULL = / <> / < anything is unknown — the row is not returned (also under not.)
  switch (f.op) {
    case "eq": r = TSRE.test(x) && TSRE.test(f.val) ? cmp(x, f.val) === 0 : x === f.val; break;
    case "neq": r = !(TSRE.test(x) && TSRE.test(f.val) ? cmp(x, f.val) === 0 : x === f.val); break;
    case "gt": r = x != null && cmp(x, f.val) > 0; break;
    case "gte": r = x != null && cmp(x, f.val) >= 0; break;
    case "lt": r = x != null && cmp(x, f.val) < 0; break;
    case "lte": r = x != null && cmp(x, f.val) <= 0; break;
    case "in": r = f.val.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, "")).includes(x); break;
    case "is": r = f.val === "null" ? x == null : x != null && String(row[f.col]) === f.val; break;
  }
  return f.neg ? !r : r;
}
// 11.12: columns every appts row has on the server (null unless set) — seeded rows need not carry them
const NULLCOLS = { hold_until: 1, booked_at: 1, cancelled_by: 1, cancelled_at: 1 };
function pick(row, sel) {
  if (!sel || sel === "*") return { ...row };
  const o = {};
  for (const c of sel.split(",")) { const k = c.trim(); if (!(k in row)) { if (NULLCOLS[k]) { o[k] = null; continue; } return null; } o[k] = row[k]; }
  return o;
}

// Attach the fake backend to a browser context. `ctl` lets a test break the network or the session.

// 29.11: the live database's check constraints (pg_constraint, 29.11) — a write the real server would refuse is refused
// here too (HTTP 400, code 23514), so a test catches it (the «reg_hide» refusal of 29.11 slipped through)
const HHMM = /^([01][0-9]|2[0-3]):[0-5][0-9]$/, HHMMS = /^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/;
const len = (x) => String(x == null ? "" : x).length, nn = (x) => x === null || x === undefined, inR = (x, a, b) => nn(x) || (+x >= a && +x <= b);
const DBCHECK = {
  appts: (r) => (["wait", "paid", "cancel", "noshow", "hold"].includes(r.status) || nn(r.status) ? "" : "appts_status_check") || (!r.date || (r.date >= "2020-01-01" && r.date <= "2099-12-31") ? "" : "ruqya_appts_date") ||
    (inR(r.duration, 5, 960) ? "" : "ruqya_appts_duration") || (inR(r.follow, 0, 3) ? "" : "ruqya_appts_follow") || (nn(r.place) || ["ofis", "onlayn", "unvan"].includes(r.place) ? "" : "ruqya_appts_place") ||
    (inR(r.price, 0, 1000000) ? "" : "ruqya_appts_price") || (len(r.service) <= 100 ? "" : "ruqya_appts_service") || (cpl(r.name) <= 200 && cpl(r.phone) <= 60 && cpl(r.note) <= 2000 ? "" : "ruqya_appts_text") || (r.status === "hold" && nn(r.hold_until) ? "ruqya_appts_hold" : "") || (inR(r.share, 0, 1000000) ? "" : "ruqya_appts_share") ||
    (nn(r.time) || HHMM.test(r.time) ? "" : "ruqya_appts_time"),
  staff: (r) => (len(r.name) <= 60 ? "" : "ruqya_staff_name_len") || (nn(r.role) || ["agent", "specialist", "admin"].includes(r.role) ? "" : "ruqya_staff_role") || (nn(r.want) || ["agent", "specialist"].includes(r.want) ? "" : "ruqya_staff_want"),
  expenses: (r) => (inR(r.amount, 0, 1000000) ? "" : "ruqya_expenses_amount") || (len(r.title) <= 300 ? "" : "ruqya_expenses_text"),
  product_sales: (r) => (inR(r.amount, 0, 1000000) ? "" : "ruqya_products_amount") || (len(r.names) <= 2000 ? "" : "ruqya_products_names") || (inR(r.price, 0, 1000000) ? "" : "ruqya_psales_price") || (inR(r.qty, 1, 1000) ? "" : "ruqya_psales_qty"),
  breaks: (r) => (!r.date_from || !r.date_to || r.date_to >= r.date_from ? "" : "breaks_dates_ok") || (nn(r.days) || (Array.isArray(r.days) && r.days.length >= 1 && r.days.length <= 7 && r.days.every((d) => d >= 1 && d <= 7)) ? "" : "breaks_days_ok") ||
    (inR(r.mday, 1, 31) ? "" : "ruqya_breaks_mday") || (nn(r.skip) || r.skip.length <= 400 ? "" : "ruqya_breaks_skip") || (len(r.title) <= 100 && (nn(r.start_time) || HHMMS.test(r.start_time)) && (nn(r.end_time) || HHMMS.test(r.end_time)) ? "" : "ruqya_breaks_text"),
  stat_edits: (r) => (len(r.agent_id) >= 1 && len(r.agent_id) <= 64 ? "" : "stat_edits_agent_id_check") || (["r", "w", "s", "a", "b"].includes(r.col) ? "" : "stat_edits_col_check") || (r.kind === "sales" ? "" : "stat_edits_kind_check") ||
    (["day", "week", "month"].includes(r.per) ? "" : "stat_edits_per_check") || (+r.value >= 0 && +r.value <= 100000 ? "" : "stat_edits_value_check") || (!r.period_start || (r.period_start >= "2020-01-01" && r.period_start <= "2099-12-31") ? "" : "stat_edits_period_start_check"),
  products: (r) => (String(r.name || "").trim().length >= 1 && String(r.name || "").trim().length <= 60 ? "" : "products_name_check") || (inR(r.price, 0, 1000000) ? "" : "products_price_check") || (inR(r.sort, -100000, 100000) ? "" : "products_sort_check"),
  product_shares: (r) => ((nn(r.pct) !== nn(r.amt)) && (nn(r.pct) || (+r.pct > 0 && +r.pct <= 100)) && (nn(r.amt) || (+r.amt > 0 && +r.amt <= 1000000)) ? "" : "product_shares_rule"),
  service_shares: (r) => ((nn(r.pct) !== nn(r.amt)) && (nn(r.pct) || (+r.pct > 0 && +r.pct <= 100)) && (nn(r.amt) || (+r.amt > 0 && +r.amt <= 1000000)) ? "" : "service_shares_rule") || (len(r.service) >= 1 && len(r.service) <= 100 ? "" : "service_shares_service_check"),
  app_settings: (r) => (["presets", "reg_hide", "edit_grants", "work", "svc_ban", "brk_grants"].includes(r.id) ? "" : "app_settings_id_check") || (r.value && typeof r.value === "object" && !Array.isArray(r.value) && JSON.stringify(r.value).length <= 200000 ? "" : "app_settings_value_check"),
  app_errors: (r) => (cpl(r.m) >= 1 && cpl(r.m) <= 400 ? "" : "app_errors_m_check") || (cpl(r.s) <= 600 ? "" : "app_errors_s_check") || (cpl(r.tab) <= 20 ? "" : "app_errors_tab_check") || (cpl(r.ua) <= 200 ? "" : "app_errors_ua_check") || (cpl(r.v) <= 40 ? "" : "app_errors_v_check"),
  blocked_phones: (r) => (cpl(r.name) <= 100 ? "" : "blocked_phones_name_check") || (cpl(r.note) <= 300 ? "" : "blocked_phones_note_check") || (cpl(r.phone) <= 40 ? "" : "blocked_phones_phone_check"),
  registrations: (r) => { const d = String(r.phone || "").replace(/\D/g, "").length; return len(r.phone) <= 40 && d >= 9 && d <= 15 ? "" : "registrations_phone_check"; },
};
// 01.01.2027: «Qeydlər» (sql/2027-01-01-notes.sql), checked against the database by tests/t/99-20270101-notes-db.js
const NOTE_COLS = { note_folders: { INSERT: ["id", "name"], UPDATE: ["name"] }, notes: { INSERT: ["id", "folder_id", "title", "body"], UPDATE: ["folder_id", "title", "body"] } };
const NOTE_EMO = /[\u{1F000}-\u{1FFFF}\u{E0000}-\u{E007F}\u2600-\u27BF\u2B00-\u2BFF\u231A\u231B\u2328\u23CF\u23E9-\u23FA\u25B6\u25C0\u25FB-\u25FE\u3030\u303D\u3297\u3299\u20E3\uFE0F\uFFFC]/u;
const NOTE_SEEN = /[^\u0009-\u000D\u0020\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/;
// 02.01.2027: what PostgreSQL refuses before any trigger: a sign it cannot store (a NUL, half of an emoji), a day that does not
// exist, half a minute; columns that may not be null; a booking / break of a specialist that is not there
const PGINT = { appts: ["duration", "follow"], stat_edits: ["value"], breaks: ["mday"] }, PGDATE = { appts: ["date"], stat_edits: ["period_start"], breaks: ["date_from", "date_to"] };
const NOTNULL = { appts: ["reader_id", "date", "time", "name", "price", "share", "status", "settled", "service", "duration", "confirmed", "place"], breaks: ["title", "start_time", "end_time"], readers: ["name", "price", "share", "archived"], staff: ["name", "hide_stats"],
  stat_edits: ["kind", "per", "period_start", "agent_id", "col", "value"], app_settings: ["value"], blocked_phones: ["phone", "name", "note"], registrations: ["phone"], app_errors: ["m"] };
function badValue(t, body) {
  const js = JSON.stringify(body);
  if (/(^|[^\\])(\\\\)*\\u0000/.test(js)) return RAISE(400, "22P05", "unsupported Unicode escape sequence");
  if (/(^|[^\\])(\\\\)*\\ud[89a-f][0-9a-f]{2}/.test(js)) return RAISE(400, "22P02", "invalid input syntax for type json");   // JSON.stringify writes only a half pair as \\udXXX
  for (const r of [].concat(body)) {
    for (const k of PGINT[t] || []) if (r[k] != null && !/^-?\d+$/.test(String(r[k]))) return RAISE(400, "22P02", "invalid input syntax for type integer: \"" + r[k] + "\"");
    for (const k of PGDATE[t] || []) if (r[k] != null) { const d = new Date(r[k] + "T00:00:00Z"); if (isNaN(d) || d.toISOString().slice(0, 10) !== r[k]) return RAISE(400, "22008", "date/time field value out of range: \"" + r[k] + "\""); }
  }
  return null;
}
// a specialist that is not there; one typed number per cell of the statistics (stat_edits_uniq)
function fkUniq(t, plan, db) {
  if ((t === "appts" || t === "breaks") && plan.some((q) => q.row.reader_id != null && (!q.ex || q.ex.reader_id !== q.row.reader_id) && !db.readers.some((x) => x.id === q.row.reader_id))) return RAISE(409, "23503", "insert or update on table \"" + t + "\" violates foreign key constraint \"" + t + "_reader_id_fkey\"");
  if (t === "readers" && plan.some((q) => (!q.ex || q.ex.name !== q.row.name) && db[t].some((x) => x.id !== q.row.id && lowPg(x.name) === lowPg(q.row.name)))) return RAISE(409, "23505", "duplicate key value violates unique constraint \"readers_name_norm\"");
  const key = (x) => [x.kind, x.per, x.period_start, x.agent_id, x.col].join("|");
  if (t === "stat_edits" && plan.some((q) => db[t].some((x) => x.id !== q.row.id && key(x) === key(q.row)))) return RAISE(409, "23505", "duplicate key value violates unique constraint \"stat_edits_uniq\"");
  return null;
}
const nullErr = (t, rows) => { for (const r of rows) for (const k of NOTNULL[t] || []) if (r[k] == null) return RAISE(400, "23502", "null value in column \"" + k + "\" of relation \"" + t + "\" violates not-null constraint"); return null; };
const digPg = (x) => String(x == null ? "" : x).replace(/[\u0660-\u0669\u06f0-\u06f9\uff10-\uff19]/g, (c) => (c.charCodeAt(0) & 15) % 10 || 0).replace(/[^0-9]/g, "");   // private.ruqya_phone_digits
const lowPg = (x) => String(x == null ? "" : x).replace(/^ +| +$/g, "").replace(/\u0130/g, "i").toLowerCase();   // lower(btrim())
const nameTidy = (x) => String(x).normalize("NFC").replace(/[\s\u00a0\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u2064\u3000\ufeff]+/g, " ").trim();
// public.ruqya_staff_guard: nw is changed in place
function staffGuard(op, nw, old, u, db) {
  if (nw.name != null && (op === "INSERT" || nw.name !== old.name)) { nw.name = nameTidy(nw.name); if (!nw.name) return RAISE(400, "23514", "Adi yazin"); }
  if (u.own) return null;
  const OWN = "bad097d4-5edc-402b-ad59-f633252c35d9", df = (k) => (nw[k] == null ? null : nw[k]) !== (old[k] == null ? null : old[k]);
  if (!u.admin && (op === "INSERT" ? !!nw.hide_stats : !!nw.hide_stats !== !!old.hide_stats)) return RAISE(403, "42501", "Statistikani admin deyisir");
  if (op === "UPDATE") { if (df("id")) return RAISE(403, "42501", "Hesab nomresi deyismir"); if (old.id === OWN && (df("name") || df("role"))) return RAISE(403, "42501", "Esas adminin melumati deyismir"); }
  if (nw.name != null && (op === "INSERT" || df("name") || df("role") || df("want")) && db.staff.some((x) => x.id !== nw.id && lowPg(x.name) === lowPg(nw.name) && !((nw.role || nw.want || "") === "specialist" && x.role === "specialist"))) return RAISE(409, "23505", "Bu ad artiq var");
  if (op === "INSERT") { if (!u.admin) nw.role = null; }
  else {
    if (df("role")) { if (!u.admin) return RAISE(403, "42501", "Rolu admin deyisir"); if (old.id === u.uid && old.role === "admin") nw.role = old.role; }
    if (!u.admin && old.role === "specialist" && df("name")) return RAISE(403, "42501", "Mutexessisin adini admin deyisir");
  }
  return null;
}
const cpl = (x) => [...String(x == null ? "" : x)].length, seenSign = (x) => /[^\s\u180E\u200B-\u200F\u2028-\u202F\u205F-\u2064\uFEFF]/.test(x);
DBCHECK.note_folders = (r) => (cpl(r.name) <= 60 && seenSign(r.name) ? "" : "note_folders_name_len");
DBCHECK.notes = (r) => (cpl(r.title) <= 120 && seenSign(r.title) ? "" : "notes_title_len") || (cpl(r.body) <= 20000 ? "" : "notes_body_len");
// ruqya_note_rules: the server's own columns, text only, the limits
function noteRules(t, op, nw, old, u, db, now) {
  if (op === "INSERT") { nw.owner = u.uid; nw.created_at = now; nw.updated_at = now; }
  else { nw.id = old.id; nw.owner = old.owner; nw.created_at = old.created_at; nw.updated_at = cmp(now, String(old.updated_at)) > 0 ? now : pgTs(Math.floor(tsKey(String(old.updated_at)) / 1000) + 1); }
  if (NOTE_EMO.test(t === "notes" ? nw.title + " " + nw.body : nw.name)) return RAISE(400, "23514", "Qeyd: yalniz metn");
  { const nm = t === "notes" ? nw.title : nw.name; if (nm != null && !NOTE_SEEN.test(nm)) return RAISE(400, "23514", "Qeyd: ad bosdur"); }
  const mine = db[t].filter((x) => x.owner === nw.owner && x.id !== nw.id);
  if (t === "note_folders") { if (op === "INSERT" && mine.length >= 100) return RAISE(413, "54000", "Qeyd: qovluq coxdur"); }
  else if (mine.length >= 1000 || mine.reduce((n, x) => n + cpl(x.body), 0) + cpl(nw.body) > 1500000) return RAISE(413, "54000", "Qeyd: yer doludur");
  for (const k of t === "notes" ? ["folder_id", "title", "body"] : ["name"]) if (nw[k] == null) return RAISE(400, "23502", "null value in column \"" + k + "\" of relation \"" + t + "\" violates not-null constraint");
  return null;
}
// the right to write the columns sent; an upsert that merges writes «id» too, which nobody may change
const noteCols = (t, op, rows, merge) => { const c = NOTE_COLS[t]; return c && (merge || rows.some((r) => Object.keys(r).some((k) => !c[op].includes(k)))) ? DENY(t) : null; };
// a note stands only in a folder of the same person (notes_folder_fk)
const noteFk = (t, rows, db) => t === "notes" && rows.some((r) => !(db.note_folders || []).some((f) => f.id === r.folder_id && f.owner === r.owner)) ? RAISE(409, "23503", "insert or update on table \"notes\" violates foreign key constraint \"notes_folder_fk\"") : null;
const dbRefuse = (route, send, t, rows) => { const f = DBCHECK[t]; if (!f) return null; for (const r of rows) { const c = f(r); if (c) { (route.__ctl && (route.__ctl.refused = route.__ctl.refused || [])) && route.__ctl.refused.push(t + ":" + c + " " + JSON.stringify(r).slice(0, 160)); return send(route, 400, { code: "23514", message: "new row for relation \"" + t + "\" violates check constraint \"" + c + "\"" }); } } return null; };
// ---------- 19.12 (c3): the server side as the live database has it (checked against a real PostgREST 12.2 on the
// copy of tests/dbcopy.js, tests/t/99-1219-mock-fidelity.js): row-level security, column rights, the appts triggers,
// server-stamped columns, merge of an upsert. opt.noRules (ctl.noRules) turns the appts triggers and row-level
// security off for a test that needs the old, permissive fake.
const RLSERR = (t) => ({ status: 403, body: { code: "42501", details: null, hint: null, message: "new row violates row-level security policy for table \"" + t + "\"" } });
const DENY = (t) => ({ status: 403, body: { code: "42501", details: null, hint: null, message: "permission denied for table " + t } });
const RAISE = (status, code, message) => ({ status, body: { code, details: null, hint: null, message } });
// columns the signed-in user may not read (2026-11-least-privilege.sql: readers.price/share — only the database owner)
const NOSEL = { readers: ["price", "share"] };
// the columns each table really has that the server fills in itself
const STAMP = { appts: 1, expenses: 1, product_sales: 1, registrations: 1 };   // ruqya_stamp: created_by / created_at are the server's
const HASUPD = { appts: 1, stat_edits: 1 };   // updated_at moves with a change (ruqya_stamp / ruqya_stat_stamp)
const TDEF = (t, now, uid) => t === "appts" ? { phone: "", note: "", status: "wait", settled: false, service: "Ruqya", duration: 90, confirmed: false, place: "ofis", follow: 0, hold_until: null, booked_at: null, cancelled_by: null, cancelled_at: null, created_by: uid, created_at: now, updated_at: now }
  : t === "breaks" ? { reader_id: null, days: null, date_from: null, date_to: null, skip: null, mday: null, created_at: now }
  : t === "app_errors" ? { at: now, uid } : t === "readers" ? { price: 150, share: 50, archived: false, color: null, created_at: now }
  : t === "staff" ? { id: uid, role: null, want: null, hide_stats: false, created_at: now } : t === "app_settings" ? { updated_at: now, updated_by: uid }
  : t === "notes" || t === "note_folders" ? { owner: uid, created_at: now, updated_at: now, ...(t === "notes" ? { body: "" } : {}) }
  : t === "registrations" ? { created_by: uid, created_at: now } : t === "stat_edits" ? { updated_at: now, updated_by: uid } : {};
function whoIs(db, uid) {
  const OWN = "bad097d4-5edc-402b-ad59-f633252c35d9", s = (db.staff || []).find((x) => x.id === uid) || null, role = s ? s.role : null;
  const admin = uid === OWN || role === "admin", all = admin || role === "agent", has = admin || role != null;
  const low = lowPg;
  const mine = role === "specialist" ? (db.readers || []).filter((r) => low(r.name) === low(s.name)).map((r) => r.id) : [];
  // 30.12: private.ruqya_brk_readers / ruqya_brk_all (sql/2026-12-30-brk-grants.sql)
  const bg = (((db.app_settings || []).find((x) => x.id === "brk_grants") || {}).value || {}).r || {};
  const brk1 = (id) => admin || mine.includes(id) || (Array.isArray(bg[id]) ? has && bg[id].includes(uid) : all);
  const brk = (id) => (id != null ? (db.readers || []).some((r) => r.id === id) && brk1(id) : admin || (all && (db.readers || []).every((r) => r.archived || brk1(r.id))));
  return { uid, own: uid === OWN, admin, all, has, mine, role, brk };
}
// per table: may the user see a row (sel), write a new row (ins), change (upd) / delete (del) an existing one
const POL = {
  appts: { sel: (u, r) => u.all || u.mine.includes(r.reader_id) },
  readers: { sel: () => true, ins: (u) => u.admin, upd: (u) => u.admin, del: (u) => u.admin },
  staff: { sel: (u, r) => r.id === u.uid || u.has, ins: (u, r) => r.id === u.uid, upd: (u, r) => r.id === u.uid || u.admin, del: () => false },
  breaks: { sel: (u, r) => u.has || (r.reader_id != null && u.mine.includes(r.reader_id)), ins: (u, r) => u.brk(r.reader_id) },
  stat_edits: { sel: (u, r) => u.admin || (u.all && r.agent_id === u.uid) },
  app_settings: { sel: (u) => u.has, ins: (u) => u.admin, upd: (u) => u.admin, del: (u) => u.admin },
  registrations: { sel: (u) => u.has, ins: (u, r) => u.has && r.created_by === u.uid, upd: () => false, del: (u, r, now) => u.admin || (u.has && r.created_by === u.uid && Date.parse(r.created_at) > now - 864e5) },
  blocked_phones: { sel: (u) => u.has, ins: (u) => u.admin, upd: () => false, del: (u) => u.admin },
  note_folders: { sel: (u, r) => u.role === "specialist" && !u.admin && r.owner === u.uid },
  notes: { sel: (u, r) => u.role === "specialist" && !u.admin && r.owner === u.uid },
  app_errors: { sel: (u) => u.admin, ins: (u, r) => r.uid === u.uid, upd: () => false, del: (u) => u.admin },
  audit_log: { sel: (u) => u.admin, ins: () => false, upd: () => false, del: () => false },
};
const pol = (t, k) => { const p = POL[t]; if (!p) return () => true; return p[k] || (k === "upd" || k === "del" ? p.ins || p.sel : p.sel); };
const tmin = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || "")); return m ? +m[1] * 60 + +m[2] : null; };
// the BEFORE triggers of public.appts in their order (ruqya_appt_hold, ruqya_appt_owner, ruqya_appt_rules,
// ruqya_no_overlap, ruqya_stamp, ruqya_z_noop); nw is changed in place (booked_at, stamps); returns a refusal or null
function apptTriggers(op, nw, old, u, db, ctl, now) {
  const nowMs = ctl.serverNow ? ctl.serverNow() : Date.now();
  // ruqya_appt_hold
  if (op === "INSERT") nw.booked_at = null; else nw.booked_at = old.booked_at == null ? null : old.booked_at;
  if (op === "UPDATE" && old.status === "hold" && (nw.status === "wait" || nw.status === "paid")) nw.booked_at = now;
  if (op === "UPDATE" && old.status === "hold" && (nw.status === "cancel" || nw.status === "noshow")) return RAISE(400, "23514", "Qayda: rezerv legv olunmur");
  if (nw.status === "hold") {
    if (op === "UPDATE" && old.status !== "hold") return RAISE(400, "23514", "Qayda: qebul rezerv ola bilmez");
    const hu = nw.hold_until == null ? null : Date.parse(nw.hold_until), release = op === "UPDATE" && hu != null && hu <= nowMs && hu < Date.parse(old.hold_until) && nw.date === old.date && String(nw.time) === String(old.time);
    if (!release && !ctl.fixedClock && (op === "INSERT" || nw.hold_until !== old.hold_until || nw.date !== old.date || String(nw.time) !== String(old.time))) {
      const st = Date.parse(nw.date + "T" + nw.time + ":00+04:00");
      if (hu == null || hu <= nowMs || hu > nowMs + 31 * 864e5 || hu > st - 23 * 3600e3) return RAISE(400, "23514", "Qayda: rezerv muddeti");
    }
  }
  // ruqya_appt_owner
  if (op === "UPDATE") {
    if ((+nw.follow || 0) !== (+old.follow || 0) && !["cancel", "noshow"].includes(old.status) && !["cancel", "noshow"].includes(nw.status)) return RAISE(403, "42501", "Xatirlatma yalniz legv olunana");
    if (!u.admin && old.created_by !== u.uid) {
      const g = ((db.app_settings || []).find((x) => x.id === "edit_grants") || {}).value, gl = g && g.g && g.g[u.uid];
      if (!(old.created_by && u.has && Array.isArray(gl) && gl.includes(old.created_by))) {
        const free = { confirmed: 1, follow: 1, settled: 1, updated_at: 1, created_by: 1, created_at: 1, booked_at: 1 };
        if (Object.keys(Object.assign({}, old, nw)).some((k) => !free[k] && JSON.stringify(nw[k] == null ? null : nw[k]) !== JSON.stringify(old[k] == null ? null : old[k]))) return RAISE(403, "42501", "Yalniz yazan ve admin deyisir");
        if (!!nw.confirmed !== !!old.confirmed && (["cancel", "noshow"].includes(old.status) || old.date < new Date(nowMs + 4 * 3600e3 - 864e5).toISOString().slice(0, 10))) return RAISE(403, "42501", "Bu qebulu tesdiqlemek olmur");
      }
    }
  }
  // ruqya_appt_rules
  const ch = (k) => op === "INSERT" || String(nw[k]) !== String(old[k]);
  if (ch("name") && !String(nw.name || "").replace(/^ +| +$/g, "")) return RAISE(400, "23514", "Qayda: ad bos");
  if (ch("phone") && !String(nw.phone || "").trim() && nw.name !== "Anonim") return RAISE(400, "23514", "Qayda: telefon");
  // 28.12: private.ruqya_phone_real (sql/2026-12-28-phone-real.sql); opts are the same rows as there
  if (!["cancel", "noshow"].includes(nw.status) && (ch("phone") || (old.status === "hold" && nw.status !== "hold")) && !(op === "UPDATE" && nw.name === "Anonim") && !phoneRealSql(nw.phone)) return RAISE(400, "23514", "Qayda: telefon nomre");
  if (ch("place") && !["ofis", "onlayn", "unvan"].includes(nw.place || "")) return RAISE(400, "23514", "Qayda: yer");
  if (ch("service") && !["Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel", "Psixoloq"].includes(nw.service || "")) return RAISE(400, "23514", "Qayda: xidmet");
  if (ch("price") && (nw.price == null || +nw.price < 0)) return RAISE(400, "23514", "Qayda: qiymet");
  if (ch("time") || ch("duration")) { const d = nw.duration == null ? 90 : +nw.duration, s = tmin(nw.time);
    if (d < 30 || d > 180) return RAISE(400, "23514", "Qayda: muddet");
    if (s == null || s < 480 || s + d > 1440) return RAISE(400, "23514", "Qayda: saat"); }
  // 22.12 ruqya_blocked: the black list — nobody but an admin writes on a blocked number, brings such a booking back, converts or extends
  // its reserve; a cancelled one may get the number; an account without a role is refused by the row rights, not told who is blocked;
  // the INSERT part of an upsert of a booking that is there already passes (the UPDATE part decides)
  const offS = (x) => x === "cancel" || x === "noshow";
  if (!u.admin && u.has && !offS(nw.status) && (db.blocked_phones || []).length && !(op === "INSERT" && db.appts.some((a) => a.id === nw.id))) {
    const hit = (p, b) => b.k.length === 9 ? digPg(p).includes(b.k) : digPg(p).slice(-9) === b.k, today = new Date(nowMs + 4 * 3600e3).toISOString().slice(0, 10);
    const fresh = op === "INSERT" || ((offS(old.status) || old.status === "hold") && nw.status !== old.status) || (nw.status === "hold" && old.status === "hold" && Date.parse(nw.hold_until) > Date.parse(old.hold_until)) || (old.date < today && nw.date >= today);
    if ((fresh || (nw.phone || "") !== (old.phone || "")) && db.blocked_phones.some((b) => hit(nw.phone, b) && (fresh || !hit(old.phone, b)))) return RAISE(400, "P0001", "Pasiyent qara siyahidadir");
  }
  // ruqya_no_overlap (reads with the caller's own rights)
  const live = (a) => !["cancel", "noshow"].includes(a.status) && !(a.status === "hold" && a.hold_until && Date.parse(a.hold_until) <= nowMs);
  if (live(nw) && !(op === "UPDATE" && !["cancel", "noshow", "hold"].includes(old.status) && nw.reader_id === old.reader_id && nw.date === old.date && String(nw.time) === String(old.time) && (+nw.duration || 90) === (+old.duration || 90))) {
    const s = tmin(nw.time); if (s == null) return RAISE(400, "23514", "Saat duzgun deyil");
    const e = s + (+nw.duration || 90);
    if (nw.reader_id && nw.date && db.appts.some((a) => a.id !== nw.id && (u.all || u.mine.includes(a.reader_id)) && a.reader_id === nw.reader_id && a.date === nw.date && live(a) && tmin(a.time) < e && tmin(a.time) + (+a.duration || 90) > s)) return RAISE(409, "23505", "Bu saat artiq tutulub");
  }
  // 29.12: private.ruqya_svc_ban (sql/2026-12-29-svc-ban.sql), the last one by name
  const ban = u.has && (((db.app_settings || []).find((x) => x.id === "svc_ban") || {}).value || {}).b; if (ban && (ch("service") || ch("reader_id")) && (ban[nw.reader_id] || []).includes(nw.service)) return RAISE(400, "23514", "Qayda: xidmet mutexessis");
  return null;
}
const sameRow = (a, b, skip) => Object.keys(Object.assign({}, a, b)).every((k) => skip.includes(k) || JSON.stringify(a[k] == null ? null : a[k]) === JSON.stringify(b[k] == null ? null : b[k]));
// what the server stores for one written row: defaults, the server's own columns, the triggers; {row} or {err}
function serverRow(t, op, sent, old, u, db, ctl, now) {
  let nw = op === "INSERT" ? { ...TDEF(t, now, u.uid), ...sent } : { ...old, ...sent };
  if (op === "UPDATE" && sent.id !== undefined && sent.id !== old.id && /^(appts|breaks|stat_edits)$/.test(t)) return { err: RAISE(403, "42501", "Qeydin nomresi deyismir") };
  if (STAMP[t]) { if (op === "INSERT") { nw.created_by = u.uid; nw.created_at = now; } else { nw.created_by = old.created_by; nw.created_at = old.created_at; } }
  if (t === "appts") {   // ruqya_cancel_mark (sql/2026-12-19-cancel-who.sql): who and when cancelled / marked «Gəlmədi»
    const gone = (x) => x === "cancel" || x === "noshow";
    if (gone(nw.status) && (op === "INSERT" || old.status !== nw.status)) { nw.cancelled_by = u.uid; nw.cancelled_at = now; }
    else if (gone(nw.status)) { nw.cancelled_by = old.cancelled_by == null ? null : old.cancelled_by; nw.cancelled_at = old.cancelled_at == null ? null : old.cancelled_at; }
    else { nw.cancelled_by = null; nw.cancelled_at = null; }
  }
  if (t === "blocked_phones" && op === "INSERT") { nw = { id: nw.id, phone: nw.phone, name: nw.name === undefined ? "" : nw.name, note: nw.note === undefined ? "" : nw.note, k: digPg(nw.phone).slice(-9), blocked_by: u.uid, created_at: now };
    if (nw.k.length < 7) return { err: RAISE(400, "23514", "Qayda: telefon") }; }
  if (t === "staff" && !ctl.noRules) { const e = staffGuard(op, nw, old, u, db); if (e) return { err: e }; }
  if (NOTE_COLS[t]) { const e = noteRules(t, op, nw, old, u, db, now); if (e) return { err: e }; }
  if (t === "stat_edits") { nw.updated_by = u.uid; nw.updated_at = now; if (op === "UPDATE" && sameRow(nw, old, ["updated_at", "updated_by"])) return { skip: true }; }   // ruqya_skip_noop: the row is not touched (and not returned)
  if (t === "appts" && !ctl.noRules) { const e = apptTriggers(op, nw, old, u, db, ctl, now); if (e) return { err: e }; }
  // ruqya_reader_name + the unique index readers_name_norm (archived columns count too)
  if (t === "readers" && nw.name != null && (op === "INSERT" || nw.name !== old.name)) { nw.name = nameTidy(nw.name);
    if (!nw.name) return { err: RAISE(400, "23514", "Adi yazin") };
  }
  if (t === "appts" && op === "INSERT") nw.booked_at = ctl.noRules ? (nw.booked_at || null) : null;
  if (t === "notes" || t === "note_folders") nw.updated_at = now;   // ruqya_note_rules: with every write
  if (HASUPD[t] && t === "appts") { nw.updated_at = now; if (op === "UPDATE" && sameRow(nw, old, ["updated_at"])) nw.updated_at = old.updated_at; }   // ruqya_z_noop
  if (op === "INSERT" && t !== "product_shares" && t !== "service_shares" && nw.id == null) nw.id = t === "app_errors" ? (db.__errSeq = Math.max(db.__errSeq || 0, db[t].reduce((m, x) => Math.max(m, +x.id || 0), 0)) + 1) : uuid();   // 19.12: a serial — rows of one insert get different ids
  return { row: nw };
}
function rtServe(ws, ctl) {
  const out = (m) => { try { ws.send(JSON.stringify(m)); } catch (e) {} };
  ctl.rtJoined = false; ctl.rtWs = ws; ctl.rtConn = (ctl.rtConn || 0) + 1;   // 18.12: a test may cut the live line (ctl.rtWs.close())
  ws.onMessage((raw) => {
    let m; try { m = JSON.parse(String(raw)); } catch (e) { return; }
    if (m.event === "phx_join") {
      const pc = (((m.payload || {}).config || {}).postgres_changes || []).map((b, i) => Object.assign({ id: 1000 + i }, b));
      out({ topic: m.topic, event: "phx_reply", payload: { status: "ok", response: { postgres_changes: pc } }, ref: m.ref, join_ref: m.join_ref });
      ctl.rtTopic = m.topic; ctl.rtIds = pc.map((b) => b.id); ctl.rtJoined = true;
    } else if (m.event === "heartbeat" || m.event === "access_token") out({ topic: m.topic, event: "phx_reply", payload: { status: "ok", response: {} }, ref: m.ref });
  });
  const ty = (v) => typeof v === "number" ? "numeric" : typeof v === "boolean" ? "bool" : "text";
  ctl.rt = (type, table, rec, old) => {
    const r = rec || {}, o = old || {}, cols = Object.keys(Object.assign({}, o, r)).map((k) => ({ name: k, type: ty(r[k] != null ? r[k] : o[k]) }));
    out({ topic: ctl.rtTopic, event: "postgres_changes", ref: null, payload: { ids: ctl.rtIds, data: { type, table, schema: "public", commit_timestamp: new Date().toISOString(), columns: cols, record: type === "DELETE" ? {} : r, old_record: type === "INSERT" ? {} : o, errors: null } } });
  };
}
async function attach(context, db, ctl) {
  ctl.log = [];
  const send = (route, status, body, headers = {}) =>
    route.fulfill({ status, headers: { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*", ...headers }, body: body === undefined ? "" : JSON.stringify(body) });
  await context.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await context.route("https://fonts.gstatic.com/**", (r) => r.abort());
  // 01.12: a test may play the live line (opt.rt): the Phoenix protocol of Supabase Realtime, enough to join and to receive
  // postgres_changes; ctl.rt(type, table, record, old) sends one change. Without opt.rt every WebSocket is closed (as before).
  try { await context.routeWebSocket(/supabase\.co/, (ws) => { if (!ctl.rtOn) return ws.close(); rtServe(ws, ctl); }); } catch (e) {}
  await context.route(SB + "/**", async (route) => {
    const req = route.request(), url = new URL(req.url()), m = req.method();
    if (m === "OPTIONS") return send(route, 204);
    const p = url.pathname;
    ctl.log.push(m + " " + p + url.search);
    if (ctl.offline) return route.abort("internetdisconnected");
    // 07.12: a test may make one server function fail a few times (opt.failRpc = { name: times }): 503, as a busy server
    // 18.12 (d): or one answer of one function (opt/ctl.failRpc = { name: { status, body } | "net" }), used once
    if (ctl.failRpc && p.indexOf("/rest/v1/rpc/") === 0 && ctl.failRpc[p.slice(13)] && typeof ctl.failRpc[p.slice(13)] !== "number") { const f = ctl.failRpc[p.slice(13)]; delete ctl.failRpc[p.slice(13)]; return f === "net" ? route.abort("connectionreset") : send(route, f.status, f.body); }
    if (ctl.failRpc && p.indexOf("/rest/v1/rpc/") === 0 && ctl.failRpc[p.slice(13)] > 0) { ctl.failRpc[p.slice(13)]--; return send(route, 503, { code: "XX000", message: "busy" }); }
    // a bad mobile network (out/monkey.js CHAOS=1): random delays; some writes fail (server error or the line drops)
    if (ctl.chaos && !/\/auth\/v1\//.test(p)) { const c = ctl.chaos, rnd = c.rnd || Math.random; await new Promise((r) => setTimeout(r, Math.floor(rnd() * (c.delay || 0))));
      if (/^(POST|PATCH|DELETE)$/.test(m) && !/\/rpc\/ruqya_(notify|push)_/.test(p)) { const x = rnd(); if (x < (c.fail || 0)) { ctl.chaosHits = (ctl.chaosHits || 0) + 1; return send(route, 500, { code: "XX000", message: "chaos" }); } if (x < (c.fail || 0) + (c.drop || 0)) { ctl.chaosHits = (ctl.chaosHits || 0) + 1; return route.abort("connectionreset"); } } }
    const uid = ctl.uid;
    if (p === "/auth/v1/settings") return send(route, 200, { disable_signup: true, external: { anonymous_users: false } });
    if (p === "/auth/v1/token") {
      if (ctl.authDown) return send(route, 400, { error: "invalid_grant", error_description: "Invalid Refresh Token" });
      // the sign-in server itself failing (seen live 22.11: «error finding refresh token: timeout», «unexpected EOF»)
      if (ctl.auth500 && !JSON.parse(req.postData() || "{}").email) { ctl.auth500--; return send(route, ctl.auth5xx || 500, { code: 500, error_code: "unexpected_failure", msg: "500: error finding refresh token: timeout: context canceled" }); }
      const body = JSON.parse(req.postData() || "{}");
      const id = body.email ? (body.email.startsWith("agent") ? AGENT : body.email.startsWith("spec") ? SPEC : OWNER) : uid;
      ctl.uid = id; ctl.expired = false;
      return send(route, 200, session(id));
    }
    if (p === "/auth/v1/user") return ctl.expired ? send(route, 401, { code: 401, msg: "JWT expired" }) : send(route, 200, user(uid));
    if (p === "/auth/v1/logout") return send(route, 204);
    if (p.startsWith("/rest/v1/rpc/")) {
      const fn = p.slice(13), a = JSON.parse(req.postData() || "{}");
      if (ctl.expired) return send(route, 401, { code: "PGRST301", details: null, hint: null, message: "JWT expired" });   // 19.12 (c3): as for a table
      if (ctl.noRpc && /^ruqya_hist/.test(fn)) return send(route, 404, { code: "PGRST202", message: "Could not find the function" });
      ctl.rpc = (ctl.rpc || []).concat(fn);
      const hu = whoIs(db, uid), old = () => db.appts.filter((r) => r.date >= a.since && r.date < a.before && (ctl.noRules || pol("appts", "sel")(hu, r, Date.now())));   // the read rule of appts, as on the server: a specialist gets his own column only
      // 30.11: like PostgREST on a set-returning function: «order» (col.asc,…), offset/limit, at most 1000 rows (db max-rows)
      const rpcPage = (rows) => { const ord = (url.searchParams.get("order") || "").split(",").filter(Boolean).map((o) => o.split(".")[0]);
        if (ord.length) rows = rows.slice().sort((x, y) => { for (const c of ord) { const u = String(x[c] == null ? "" : x[c]), v = String(y[c] == null ? "" : y[c]); if (u !== v) return u < v ? -1 : 1; } return 0; });
        const off = +url.searchParams.get("offset") || 0, lim = Math.min(+url.searchParams.get("limit") || 1000, 1000); ctl.rpcPages = (ctl.rpcPages || 0) + 1; return rows.slice(off, off + lim); };
      // P-05: the page function (keyset: after_k, lim ≤ 1000); ctl.noPage = a database without it (older install)
      if (fn === "ruqya_hist_patients_page" && ctl.noPage) return send(route, 404, { code: "PGRST202", message: "Could not find the function public.ruqya_hist_patients_page" });
      if (fn === "ruqya_hist_patients" || fn === "ruqya_hist_patients_page") {
        const g = {};
        old().filter((r) => r.status !== "hold").sort((x, y) => (x.date !== y.date ? (x.date < y.date ? 1 : -1) : x.id < y.id ? -1 : 1)).forEach((r) => {   // 11.12: as the server: a reserve is no visit
          const k = pkey(r), o = g[k] || (g[k] = { k, name: r.name, phone: null, n: 0, noshow: 0, cancel: 0, last: r.date, first: null, lastok: ctl.noLastOk ? undefined : null });
          if (!o.phone && r.phone) o.phone = r.phone;   // the newest number; none = null, as the server
          const st = r.status === "cancel" && (+r.follow || 0) >= 3 ? "wait" : r.status;   // «Satış edildi» counts as successful (as on the server)
          if (st === "cancel") o.cancel++; else if (st === "noshow") o.noshow++; else { o.n++; if (!o.first || r.date < o.first) o.first = r.date; if (!ctl.noLastOk && (!o.lastok || r.date > o.lastok)) o.lastok = r.date; }
        });
        // like PostgREST: at most 1000 rows per answer (db max-rows), paging with offset/limit
        const all = Object.values(g).sort((x, y) => (x.k < y.k ? -1 : 1));
        if (fn === "ruqya_hist_patients_page") { const after = a.after_k || ""; return send(route, 200, all.filter((x) => x.k > after).slice(0, Math.max(1, Math.min(+a.lim || 1000, 1000)))); }
        const off = +url.searchParams.get("offset") || 0, lim = Math.min(+url.searchParams.get("limit") || 1000, 1000);
        return send(route, 200, all.slice(off, off + lim));
      }
      // owner 18.11: the caller's own patients (name, phone), two years, latest name per patient
      if (fn === "ruqya_my_contacts") { const g = {}; db.appts.filter((r) => r.created_by === uid && r.date >= a.since && String(r.phone || "").trim()).sort((x, y) => (x.date !== y.date ? (x.date < y.date ? 1 : -1) : x.id < y.id ? -1 : 1)).forEach((r) => { const k = String(r.phone).replace(/\D/g, "").slice(-9); /* one contact per number (audit 5: not per patient key) */ if (!g[k]) g[k] = { name: r.name, phone: r.phone }; }); return send(route, 200, rpcPage(Object.values(g).sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0)))); }
      // 24.11 wave 2 (sql/2026-11-wave2.sql): VIP (≥ min_vip visits not cancelled up to today) and «mine»; merging duplicates
      if (fn === "ruqya_patient_marks" && (ctl.noMarks || db.__noMarks)) return send(route, 404, { code: "PGRST202", message: "Could not find the function" });
      // 22.12: cx = cancelled bookings («Satış edildi» is none), rows with cx ≥ 2 come for everyone; ctl.noCx = a database without it
      if (fn === "ruqya_patient_marks") { const g = {}, t = bakuToday(), mu = whoIs(db, uid);   // the read rule of appts, as private.ruqya_marks_rows: a specialist gets the counts of his own column only
        db.appts.filter((r) => r.date >= bakuToday(-800) && r.status !== "hold" && (ctl.noRules || pol("appts", "sel")(mu, r, Date.now()))).forEach((r) => { const k = pkey(r), o = g[k] || (g[k] = { k, n: 0, mine: false, cx: 0 }); if (r.status === "cancel" && (+r.follow || 0) < 3) o.cx++; if ((!["cancel", "noshow"].includes(r.status) || (r.status === "cancel" && (+r.follow || 0) >= 3)) && r.date <= t) o.n++; if (r.created_by === uid) o.mine = true; });
        return send(route, 200, rpcPage(Object.values(g).filter((x) => x.n >= (a.min_vip || 5) || x.mine || (x.cx >= 2 && !ctl.noCx)).map((x) => ({ k: x.k, vip: x.n >= (a.min_vip || 5), mine: x.mine, ...(ctl.noCx ? {} : { cx: x.cx }) })))); }
      if (fn === "ruqya_merge_patients") { if (!hu.admin) return send(route, 403, { code: "42501", message: "Yalniz admin birlesdirir" });
        const nm = String(a.p_name || "").trim().replace(/\s+/g, " "), kl = a.keys || [], bad = !nm || cpl(nm) > 80 ? "Ad duzgun deyil" : kl.length < 1 || kl.length > 20 ? "Acar sayi duzgun deyil" : new Set(kl.map((x) => x.split("|")[0])).size !== 1 || kl.some((x) => !/^p[0-9]{7,9}\|/.test(x)) ? "Yalniz eyni nomre birlesdirilir" : "";
        if (bad) return send(route, 400, { code: "22023", details: null, hint: null, message: bad }); let n = 0; const now = new Date().toISOString();
        db.appts.forEach((r) => { if (a.keys.includes(pkey(r)) && r.name !== nm) { r.name = nm; r.updated_at = now; n++; } }); ctl.merged = (ctl.merged || 0) + 1; return send(route, 200, n); }
      // 03.12 (sql/2026-12-patient-links.sql): per patient the specialists, authors and reminder levels of two years
      if (fn === "ruqya_patient_links" && ctl.noLinks) return send(route, 404, { code: "PGRST202", message: "Could not find the function" });
      if (fn === "ruqya_patient_links") { ctl.links = (ctl.links || 0) + 1; const g = {};
        db.appts.filter((r) => r.date >= a.since && r.status !== "hold" && (ctl.noRules || pol("appts", "sel")(hu, r, Date.now()))).forEach((r) => { const k = pkey(r), o = g[k] || (g[k] = { k, rids: [], bys: [], fols: [] });
          if (r.reader_id && !o.rids.includes(r.reader_id)) o.rids.push(r.reader_id); if (r.created_by && !o.bys.includes(r.created_by)) o.bys.push(r.created_by);
          const f = +r.follow || 0; if (["cancel", "noshow"].includes(r.status) && f > 0 && !o.fols.includes(f)) o.fols.push(f); });
        return send(route, 200, rpcPage(Object.values(g).map((x) => ({ k: x.k, rids: x.rids.length ? x.rids : null, bys: x.bys.length ? x.bys : null, fols: x.fols.length ? x.fols : null })))); }
      if (fn === "ruqya_hist_visits") return send(route, 200, old().filter((r) => pkey(r) === a.key && r.status !== "hold").sort((x, y) => (x.date !== y.date ? (x.date < y.date ? 1 : -1) : x.id < y.id ? -1 : 1)).slice(0, 500).map(({ id, reader_id, date, name, phone, status, created_by, follow }) => {
        // as sql/2026-12-18-hist-visits-sold.sql: a «Satış edildi» (cancel + follow 3) comes as status wait + sold true
        const sold = status === "cancel" && (+follow || 0) >= 3; return { id, reader_id, date, name, phone, status: sold ? "wait" : status, created_by, sold }; }));
      if (fn === "ruqya_anonymize") {
        if (!hu.admin) return send(route, 403, { code: "42501", message: "Yalniz admin anonimlesdirir" });
        const hit = db.appts.filter((r) => pkey(r) === a.key);
        if (!hit.length) return send(route, 400, { code: "22023", details: null, hint: null, message: "Pasiyent yoxdur" });
        hit.forEach((r) => Object.assign(r, { name: "Anonim", phone: "", note: "" }));
        return send(route, 200, hit.length);
      }
      // 08.12: notifications removed (sql/2026-12-drop-notify.sql) — the functions are gone, as on the live server
      if (/^ruqya_(notify|push)_/.test(fn)) return send(route, 404, { code: "PGRST202", message: "Could not find the function public." + fn });
      // 19.12 (c3): the colour of a column (admin only; a void function answers 204)
      if (fn === "ruqya_set_color") { if (!whoIs(db, uid).admin) return send(route, 403, { code: "42501", details: null, hint: null, message: "Rengi admin deyisir" });
        if (!/^#[0-9a-fA-F]{6}$/.test(String(a.c || ""))) return send(route, 400, { code: "23514", details: null, hint: null, message: "Reng duzgun deyil" });
        const r = db.readers.find((x) => x.id === a.rid); if (r) r.color = a.c; return send(route, 204); }
      if (fn === "ruqya_restore") { if (!hu.admin) return send(route, 403, { code: "42501", details: null, hint: null, message: "Yalniz admin berpa edir" });
        // the journal's row of the deletion comes back (a journal row without «old» — older tests — only answers)
        const l = (db.audit_log || []).find((x) => +x.id === +a.aid); if (!l || (l.op && l.op !== "DELETE")) return send(route, 400, { code: "22023", details: null, hint: null, message: "Berpa ucun qeyd yoxdur" });
        const to = l.tbl && db[l.tbl]; if (to && to.some((x) => String(x.id) === String(l.row_id))) return send(route, 409, { code: "23505", details: null, hint: null, message: "Artiq berpa olunub" });
        return send(route, 200, "ok"); }
      // a function the database does not have (as PostgREST: 404 PGRST202)
      return send(route, 404, { code: "PGRST202", details: null, hint: null, message: "Could not find the function public." + fn + " in the schema cache" });
    }
    const t = p.replace("/rest/v1/", "");
    if (!db[t]) return send(route, 404, { code: "42P01", details: null, hint: null, message: "relation \"public." + t + "\" does not exist" });
    if (ctl.expired) return send(route, 401, { code: "PGRST301", details: null, hint: null, message: "JWT expired" });
    if (ctl.failWrite && m !== "GET" && m !== "HEAD") { const f = ctl.failWrite; ctl.failWrite = null; return f === "net" ? route.abort("connectionreset") : send(route, f.status, f.body); }
    const fl = parseFilters(url), prefer = req.headers()["prefer"] || "", sel = url.searchParams.get("select");
    const rls = !ctl.noRules, u = whoIs(db, uid), nowMs = Date.now(), now = pgTs(nowMs);
    const seen = (r) => !rls || pol(t, "sel")(u, r, nowMs);
    // 19.12 (c3): a column the user may not read (readers.price/share) — asked for, or «*» — is refused, as the server does
    const noSel = (cols) => rls && NOSEL[t] && (!cols || cols === "*" || cols.split(",").some((c) => NOSEL[t].includes(c.trim())));
    const out = (rows) => rows.map((r) => pick(r, sel));
    function rep() { return /return=representation/.test(prefer); }
    if (m === "GET" || m === "HEAD") {
      if (noSel(sel)) return send(route, 403, DENY(t).body);
      let rows = db[t].filter((r) => seen(r) && fl.every((f) => test(r, f)));
      // 19.12 (c3): «order=a.desc,b» as PostgREST (ascending puts nulls last, descending first) — the fake ignored it
      const ord = (url.searchParams.get("order") || "").split(",").filter(Boolean).map((o) => { const q = o.split("."); return { c: q[0], d: q.includes("desc"), nf: q.includes("nullsfirst") ? true : q.includes("nullslast") ? false : q.includes("desc") }; });
      if (ord.length) rows = rows.slice().sort((x, y) => { for (const o of ord) { const a = x[o.c], b = y[o.c]; if (a == null && b == null) continue; if (a == null) return o.nf ? -1 : 1; if (b == null) return o.nf ? 1 : -1;
        const c = cmp(typeof a === "object" ? JSON.stringify(a) : String(a), typeof b === "object" ? JSON.stringify(b) : String(b)); if (c) return o.d ? -c : c; } return 0; });
      rows = out(rows);
      if (rows.some((r) => r === null)) return send(route, 400, { code: "42703", details: null, hint: null, message: "column does not exist" });
      // like Supabase (db-max-rows 1000): no answer is longer than 1000 rows, whatever the limit asked
      const off = +url.searchParams.get("offset") || 0, lim = url.searchParams.get("limit"), total = rows.length;
      rows = rows.slice(off, off + Math.min(lim ? +lim : 1000, 1000));
      // 29.11: count=exact (a head request asks only for the number) — the total in Content-Range, like PostgREST
      if (/count=exact/.test(prefer)) return send(route, 200, m === "HEAD" ? undefined : rows, { "content-range": (rows.length ? off + "-" + (off + rows.length - 1) : "*") + "/" + total });
      return send(route, 200, rows);
    }
    if (rep() && sel && noSel(sel)) return send(route, 403, DENY(t).body);
    if (m === "POST") {
      let b = JSON.parse(req.postData() || "[]"); if (!Array.isArray(b)) b = [b];
      // supabase-js sends «columns» for an array: a key one row lacks is NULL there, not the column's default
      const cols = url.searchParams.get("columns"); if (cols) { const cl = cols.split(",").map((c) => c.replace(/"/g, "")); b = b.map((r) => { const o = {}; cl.forEach((k) => { o[k] = r[k] === undefined ? null : r[k]; }); return o; }); }
      // 29.11: as the live check app_settings_id_check (sql/2026-11-reg-hide.sql): only these rows exist
      if (t === "app_settings" && ctl.onlyPresets && b.some((r) => r.id !== "presets")) return send(route, 400, { code: "23514", message: "new row for relation \"app_settings\" violates check constraint \"app_settings_id_check\"" });
      { const e = rls && badValue(t, b); if (e) return send(route, e.status, e.body); }
      if (t === "registrations" && ctl.failReg) { const f = ctl.failReg; ctl.failReg = null; return send(route, f.status, f.body); }
      // upsert (on_conflict=a,b, Prefer resolution=merge-duplicates): a row with the same key gets the columns sent and keeps
      // the rest (created_at, created_by, a note not sent…) — 19.12 (c3): the fake replaced the whole row with a new one;
      // resolution=ignore-duplicates keeps the stored row as it is
      const oc = url.searchParams.get("on_conflict"), ign = /ignore-duplicates/.test(prefer), merge = (!!oc && !ign) || /merge-duplicates/.test(prefer);   /* 29.12.2026: with no on_conflict PostgREST merges on the primary key (the app's «Ad» of an account, staff); the fake answered 409 and never saved it */
      const ks = oc ? oc.split(",") : t === "product_shares" ? ["product_id", "staff_id"] : t === "service_shares" ? ["reader_id", "service"] : ["id"];
      const same = (x, r) => ks.every((k) => r[k] != null && String(x[k]) === String(r[k]));
      // ON CONFLICT DO UPDATE reads the proposed values: it needs the right to read every column sent (readers.price!)
      if (merge && rls && NOSEL[t] && b.some((r) => Object.keys(r).some((k) => NOSEL[t].includes(k)))) return send(route, 403, DENY(t).body);
      { const e = rls && noteCols(t, "INSERT", b, merge); if (e) return send(route, e.status, e.body); }
      const plan = [];
      for (const r of b) {
        const ins = serverRow(t, "INSERT", r, null, u, db, ctl, now); if (ins.err) return send(route, ins.err.status, ins.err.body);
        const ex = db[t].find((x) => same(x, ins.row)) || plan.map((q) => q.row).find((x) => same(x, ins.row));
        if (rls && !pol(t, "ins")(u, ins.row, nowMs)) return send(route, 403, RLSERR(t).body);
        if (ex && ign) continue;
        if (ex && !merge) { if (t === "registrations") return send(route, 409, { code: "23505", details: null, hint: null, message: "duplicate key value violates unique constraint \"registrations_pkey_u\"" });
          return send(route, 409, { code: "23505", details: null, hint: null, message: "duplicate key value violates unique constraint \"" + t + "_pkey\"" }); }
        if (ex) {
          if (rls && !pol(t, "upd")(u, ex, nowMs)) return send(route, 403, { code: "42501", details: null, hint: null, message: "new row violates row-level security policy (USING expression) for table \"" + t + "\"" });
          // «excluded» is the row as the INSERT triggers left it (a tidied name, a role taken away), not as it was sent
          const exc = {}; Object.keys(r).forEach((k) => { exc[k] = ins.row[k]; });
          const up = serverRow(t, "UPDATE", exc, ex, u, db, ctl, now); if (up.err) return send(route, up.err.status, up.err.body);
          if (up.skip) continue;
          if (rls && !pol(t, "upd")(u, up.row, nowMs)) return send(route, 403, RLSERR(t).body);
          plan.push({ ty: "UPDATE", ex, row: up.row });
        } else plan.push({ ty: "INSERT", row: ins.row });
      }
      // 28.11: one registration per number (the last 9 digits), as the unique index
      if (t === "registrations") { const k9 = (x) => String(x.phone || "").replace(/\D/g, "").slice(-9); if (plan.some((q) => q.ty === "INSERT" && db[t].some((x) => k9(x) === k9(q.row)))) return send(route, 409, { code: "23505", details: null, hint: null, message: "duplicate key value violates unique constraint \"registrations_pkey_u\"" }); }
      if (t === "blocked_phones" && plan.some((q) => q.ty === "INSERT" && db[t].some((x) => x.k === q.row.k))) return send(route, 409, { code: "23505", details: null, hint: null, message: "duplicate key value violates unique constraint \"blocked_phones_k_u\"" });
      // checks after the triggers, as in the database; a refused write changes nothing
      { const e = rls && nullErr(t, plan.map((q) => q.row)); if (e) return send(route, e.status, e.body); }
      { route.__ctl = ctl; const refused = dbRefuse(route, send, t, plan.map((q) => q.row)); if (refused) return refused; }
      { const e = rls && fkUniq(t, plan, db); if (e) return send(route, e.status, e.body); }
      { const e = noteFk(t, plan.map((q) => q.row), db); if (e) return send(route, e.status, e.body); }
      // 18.12 (c5): several phones on one db (opt.hooks shared by their pages): hooks.before may refuse a write as a
      // database trigger would (e.g. the overlap check), hooks.after hears every change (to send it to all live lines)
      const H = ctl.hooks;
      if (H && H.before) { const e = H.before(t, "POST", plan.map((q) => ({ ...q.row })), plan.map((q) => q.ex || null), db, uid); if (e) return send(route, e.status, e.body); }
      for (const q of plan) { if (q.ex) { for (const k of Object.keys(q.ex)) delete q.ex[k]; Object.assign(q.ex, q.row); q.row = q.ex; } else db[t].push(q.row); }
      if (H && H.after) plan.forEach((q) => H.after(q.ty, t, { ...q.row }, q.ty === "UPDATE" ? { id: q.row.id } : null));
      const st = plan.length && plan.every((q) => q.ty === "UPDATE") ? 200 : 201;
      return rep() ? send(route, st, out(plan.map((q) => q.row).filter(seen))) : send(route, st);
    }
    // like PostgREST: a column asked for with .select() that the table does not have is a 400 (42703)
    if ((m === "PATCH" || m === "DELETE") && rep() && sel && db[t].length && pick(db[t][0], sel) === null) return send(route, 400, { code: "42703", details: null, hint: null, message: "column does not exist" });
    // the rows a change reaches: those the user may see and change (row-level security: others are simply not there)
    const reach = (k) => db[t].filter((r) => fl.every((f) => test(r, f)) && seen(r) && (!rls || pol(t, k)(u, r, nowMs)));
    if (m === "PATCH") {
      const b = JSON.parse(req.postData() || "{}"), hit = reach("upd"), plan = [];
      { const e = rls && badValue(t, b); if (e) return send(route, e.status, e.body); }
      { const e = rls && noteCols(t, "UPDATE", [b]); if (e) return send(route, e.status, e.body); }
      for (const r of hit) { const up = serverRow(t, "UPDATE", b, r, u, db, ctl, now); if (up.err) return send(route, up.err.status, up.err.body); if (up.skip) continue;
        if (rls && !pol(t, "upd")(u, up.row, nowMs)) return send(route, 403, RLSERR(t).body); plan.push({ ex: r, row: up.row }); }
      { const e = rls && nullErr(t, plan.map((q) => q.row)); if (e) return send(route, e.status, e.body); }
      { route.__ctl = ctl; const refused = dbRefuse(route, send, t, plan.map((q) => q.row)); if (refused) return refused; }
      { const e = rls && fkUniq(t, plan, db); if (e) return send(route, e.status, e.body); }
      { const e = noteFk(t, plan.map((q) => q.row), db); if (e) return send(route, e.status, e.body); }
      if (ctl.hooks && ctl.hooks.before) { const e = ctl.hooks.before(t, "PATCH", plan.map((q) => ({ ...q.row })), plan.map((q) => q.ex), db, uid); if (e) return send(route, e.status, e.body); }
      plan.forEach((q) => { for (const k of Object.keys(q.ex)) delete q.ex[k]; Object.assign(q.ex, q.row); if (ctl.hooks && ctl.hooks.after) ctl.hooks.after("UPDATE", t, { ...q.ex }, { id: q.ex.id }); });
      return rep() ? send(route, 200, out(plan.map((q) => q.ex).filter(seen))) : send(route, 204);
    }
    // like PostgREST: .select() after update/delete (Prefer: return=representation) answers with the rows it touched —
    // none when the row is gone or row-level security hides it
    if (m === "DELETE") {
      const hit = reach("del");
      if (t === "appts" && rls) for (const r of hit) if (!u.admin && r.created_by !== uid) return send(route, 403, { code: "42501", details: null, hint: null, message: "Yalniz yazan ve admin silir" });   // ruqya_appt_owner
      db[t] = db[t].filter((r) => hit.indexOf(r) < 0); if (t === "note_folders" && db.notes) db.notes = db.notes.filter((n) => !hit.some((f) => f.id === n.folder_id));   // on delete cascade
      if (ctl.hooks && ctl.hooks.after) hit.forEach((r) => ctl.hooks.after("DELETE", t, null, { id: r.id }));
      return rep() ? send(route, 200, out(hit)) : send(route, 204);
    }
    return send(route, 405);
  });
}
// same key as the app's pkey() and the database's ruqya_pkey()
// A5-K3: phone + name, names folded like ruqya_pnorm() (sql/2026-11-a5-patient-key.sql)
const FOLD = { "ə": "e", "ç": "c", "ş": "s", "ğ": "g", "ö": "o", "ü": "u", "ı": "i", "ё": "е" };
function pnorm(x) { return String(x || "").normalize("NFC").replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, "").toLowerCase().replace(/\u0307/g, "").replace(/[əçşğöüıё]/g, (c) => FOLD[c]).replace(/[\t\n\r \u00a0]+/g, " ").trim(); }
function phoneRealSql(p) { const AZ = /^(10|5[015]|60|7[07]|99|12|18|2[0-6]|36)[1-9][0-9]{6}/; p = String(p || "").replace(/[\u0660-\u0669\u06f0-\u06f9\uff10-\uff19]/g, (c) => (c.charCodeAt(0) & 15) % 10 || 0);
  return p.split(/[^-0-9 ()+.]+/).concat(p).some((s) => { const d = s.replace(/\([0-9]{1,3}\)\s*$/, "").replace(/[^0-9]/g, "").replace(/^00/, "");
    if (d.length < 9 || /^(\d)\1*$/.test(d)) return false;
    if (d.length === 9) return AZ.test(d);
    if (/^(994|0)/.test(d)) return AZ.test(d.replace(/^(994)?0?/, "")) || d.length > 15 || (d.length > 11 && !/^994/.test(d));
    return d.length >= 10; }); }
function pkey(r) { const d = String(r.phone || "").replace(/\D/g, ""); return d.length >= 7 ? "p" + d.slice(-9) + "|" + pnorm(r.name) : "n" + pnorm(r.name); }
function user(id) { return { id, aud: "authenticated", role: "authenticated", email: id.slice(0, 4) + "@ruqya.az", app_metadata: {}, user_metadata: {}, created_at: "2026-11-01T00:00:00Z" }; }
function session(id, expiresIn = 3600) {
  return { access_token: "tok-" + id, token_type: "bearer", expires_in: expiresIn, expires_at: Math.floor(Date.now() / 1000) + expiresIn, refresh_token: "ref-" + id, user: user(id) };
}

const tokenKey = "sb-ldkhdeehrrajvgrtieal-auth-token";

// Open the app signed in as `who` (OWNER / AGENT / SPEC). Returns { browser, page, db, ctl, close }.
async function open(who = OWNER, opt = {}) {
  const srv = await serve();
  const browser = await chromium.launch({ channel: "chrome", headless: !process.env.HEADED, args: ["--overscroll-history-navigation=0", "--disable-features=OverscrollHistoryNavigation"] })   /* a test swipe is never the desktop browser's «back» */;
  const context = await browser.newContext({ ...(opt.userAgent ? { userAgent: opt.userAgent } : {}), viewport: opt.viewport || { width: 390, height: 844 }, locale: "az-AZ", timezoneId: opt.timezoneId || "Asia/Baku", hasTouch: !!opt.touch, isMobile: !!opt.touch, bypassCSP: !!opt.bypassCSP, colorScheme: opt.colorScheme || "light" });
  const db = opt.db || seed();
  if (opt.clock) seedAway(db, opt.clock);
  const ctl = { uid: who, rtOn: !!opt.rt, failRpc: opt.failRpc || null, hooks: opt.hooks || null, noRules: !!opt.noRules };
  // 19.12 (c3): a test on a fixed page clock: the server's «now» (reserves) runs from that moment; the reserve's
  // time limits (Qayda: rezerv muddeti) are not checked there — the page clock may be moved on without the server knowing
  if (opt.clock) { const c0 = +new Date(opt.clock), t0 = Date.now(); ctl.fixedClock = true; ctl.serverNow = () => c0 + (Date.now() - t0) + (ctl.clockShift || 0); }
  await attach(context, db, ctl);
  const errors = [];
  if (who) {
    const s = session(who);
    await context.addInitScript(([k, v, lang]) => { try { if (location.protocol !== "http:") return; } catch (e) { return; } if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, v); if (lang) localStorage.setItem("ruqya.lang", lang); sessionStorage.setItem("seeded", "1"); } }, [tokenKey, JSON.stringify(s), opt.lang || ""]);
  }
  // 28.11: the start-up window asking for notification permission is put off, unless a test wants it
  if (opt.init) await context.addInitScript(opt.init[0], opt.init[1]);
  if (opt.clock) {
    // the app corrects its clock by the server's Date header: answer without one so the fake time stands
    await context.route("**/version.txt*", (r) => r.fulfill({ status: 404, body: "" }));
  }
  const page = await context.newPage();
  if (opt.clock) await page.clock.install({ time: opt.clock });
  page.on("pageerror", (e) => errors.push(String(e)));
  const base = "http://127.0.0.1:" + srv.address().port + "/";
  await page.goto(base + (opt.hash || ""));
  if (who) await page.waitForFunction(() => window.__ruqya ? true : document.querySelector("#main") && document.querySelector("#main").children.length > 0, null, { timeout: 15000 });
  return { browser, context, page, db, ctl, errors, base, close: async () => { await browser.close(); srv.close(); } };
}

function check(cond, msg) { if (!cond) throw new Error("FAIL: " + msg); }

// The calendar's day without the removed week strip (owner 24.11): ‹ › until the header shows day d (YYYY-MM-DD).
async function goDay(p, d) {
  for (let i = 0; i < 120; i++) {
    const cur = await p.evaluate(() => { const l = document.querySelector("#top .daynav.withsw .label"); return l ? l.getAttribute("data-d") : null; });
    if (!cur) { await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(250); continue; }
    if (cur === d) return;
    await p.click('#top [data-act="shift"][data-n="' + (d > cur ? 1 : -1) + '"]'); await p.waitForTimeout(80);
  }
  throw new Error("goDay: could not reach " + d);
}
// Monday … Sunday of the week of day d (as the old strip showed them)
function weekOf(d) { const t = new Date(d + "T12:00:00Z"), m = new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 864e5); return [...Array(7)].map((_, i) => new Date(m.getTime() + i * 864e5).toISOString().slice(0, 10)); }
// 08.12: «Keçən həftə» / «Keçən ay» are no longer buttons — reached from «Bu həftə» / «Bu ay» with ‹
async function goSec(p, id, act = "st-sec") {
  const past = id === "week" || id === "month", chip = id === "week" ? "cweek" : id === "month" ? "cmonth" : id;
  await p.click((act === "st-sec" ? '#top ' : '') + '[data-act="' + act + '"][data-id="' + chip + '"]');
  if (past) await p.click('#main .sthead [data-act="' + (id === "week" ? "st-wnav" : "st-mnav") + '"][data-n="-1"]');
}
const goPer = (p, id) => goSec(p, id, "st-per");
module.exports = { phoneRealSql, goSec, goPer, goDay, weekOf, open, seed, check, bakuToday, uuid, OWNER, AGENT, SPEC, R1, R2, tokenKey, session, attach, pgTs, pgCmp: cmp };
