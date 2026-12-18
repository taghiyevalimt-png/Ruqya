// 18.12 (round 6, c3: the offline copy and a start without internet).
//  A. round trip: random states (holds, «Satış edildi», nulls, empty texts, 0 vs null, false vs true, unicode, very long
//     notes, specialists with long ids) written by saveCache and read by loadCache give back the very same data
//     (the documented exceptions: drawing fields «_lane»/«_nl» are not kept; days before the window are not kept);
//  B. a version marker: the compact copy of 18.12 (round 5) keeps specialists as «~0», «~1» and leaves out the usual
//     values; the version before it (174819f) read such a copy as its own and, without internet, drew a calendar with
//     NO bookings (no column has the specialist «~0») and money as «undefined». Now the copy's owner field carries the
//     format («c2:<user>»): the older code takes it for another person's copy and waits for the internet instead. The new
//     code still reads the copies of both older versions;
//  C. another person's copy on the same phone is never read;
//  D. storage full: the sign-in (and a draft) wins over the offline copy and the patients' history;
//  E. a start with NO internet at all: the saved day, statistics, patients; a booking typed offline becomes a draft; with
//     the internet back the data loads and the draft is saved once — nothing doubled.
const L = require("../lib");
const { check } = L;
const fs = require("fs"), path = require("path"), vm = require("vm");

const UID = L.OWNER, OTHER = L.AGENT, TODAY = "2026-12-17", FROM = "2026-10-25";
function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function addD(d, n) { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

// the app's own cache code, taken from index.html and run with a fake storage
function cacheCode() {
  const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  const pick = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return html.slice(i, j); };
  return [pick("var sbMem={},sbMemOnly={};", "var sb=window.supabase"), pick('var HK="ruqya.hist.v1";', "function histKeep"),
    pick("function lsPut(", "function placeVal"), pick('var CK="ruqya.cache.v1"', "/* A phone left on a desk")].join("\n");
}
function sandbox(quota) {
  const data = {}, used = () => Object.keys(data).reduce((n, k) => n + k.length + data[k].length, 0);
  const ls = { getItem: (k) => (k in data ? data[k] : null), removeItem: (k) => { delete data[k]; },
    setItem: (k, v) => { v = String(v); const was = k in data ? k.length + data[k].length : 0; if (quota && used() - was + k.length + v.length > quota) { const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; } data[k] = v; } };
  const ctx = { localStorage: ls, document: { addEventListener() {}, hidden: false }, window: {}, Date, JSON, Math, Object, Array, String, isNaN,
    auth: { user: { id: UID }, loaded: true, provisional: false }, state: {}, pending: 0, lastFull: Date.now(), dataGen: 0, today: TODAY,
    specMe: () => false, pendingMe: () => false, mineOnly: () => true, myProds: () => [], winFrom: () => FROM, addDays: addD };
  vm.createContext(ctx); vm.runInContext(cacheCode(), ctx); ctx.__data = data; return ctx;
}
function blankState() { return { regHide: {}, grants: {}, wants: {}, hasPriv: false, hasConf: false, statEdits: [], readers: [], appts: [], expenses: [], staff: {}, breaks: [], products: [], catalog: [], shares: {}, svcPct: {}, roles: {}, roleSet: {}, presets: null }; }
function randState(r) {
  const pick = (a) => a[Math.floor(r() * a.length)], str = (n) => { let s = ""; const al = "aəbcçdeəfgğhxıijkqlmnoöprsştuüvyzАбвЖ💡 '\"\\\n</>&"; for (let i = 0; i < n; i++) s += al[Math.floor(r() * al.length)]; return s; };
  const rid = () => "aaaaaaaa-0000-4000-8000-00000000000" + Math.floor(r() * 6);
  const st = blankState();
  st.readers = [0, 1, 2, 3, 4, 5].map((i) => ({ color: pick(["", "#c9a24a"]), id: "aaaaaaaa-0000-4000-8000-00000000000" + i, name: pick(["Əli", "İlkin", str(30)]), price: pick([0, 40, 12.5]), share: pick([0, 30]), archived: r() < 0.2 }));
  st.staff = { [UID]: "Admin", [OTHER]: pick(["Nurlana", "", str(20)]) };
  st.roles = { [UID]: "admin", [OTHER]: "agent" }; st.roleSet = { [UID]: true, [OTHER]: true };
  st.breaks = [{ id: "b1", title: str(5), start: "13:00", end: "14:00", rid: pick(["", rid()]), days: pick([null, [1, 3, 5]]), from: "", to: pick(["", "2027-01-01"]), skip: pick([null, ["2026-12-19"]]), mday: pick([null, 15]) }];
  st.statEdits = [{ id: "e1", kind: "week", per: "w", s: "2026-12-11", k: OTHER, col: "y", v: pick([0, 3, -1]), by: UID }];
  st.grants = { [OTHER]: pick([true, false]) }; st.regHide = pick([{}, { x: 1 }]); st.wants = { [OTHER]: pick([null, "admin"]) };
  st.presets = pick([null, { a: [1, 2], b: "ç" }]); st.work = pick([undefined, { from: "09:00", to: "22:00" }]);
  ["hasPresets", "hasSvcPct", "hasShares", "hasCatalog", "hasHide", "hasBrkDays", "hasBrkSkip", "hasFollow", "hasPlace", "hasRole", "hasDur", "hasProducts", "hasBreaks", "hasUpd", "hasAudit", "hasColor", "hasStatEdits", "v2", "hasPriv", "hasConf"].forEach((k) => { st[k] = r() < 0.5; });
  st.hasBrkReader = true;
  const n = 20 + Math.floor(r() * 60);
  for (let i = 0; i < n; i++) {
    const hold = r() < 0.15, sold = !hold && r() < 0.15;
    const a = { sold, fol: sold ? 3 : pick([0, 0, 1, 2]), place: pick(["ofis", "ofis", "ev", ""]), id: "id-" + i + "-" + Math.floor(r() * 1e9), readerId: r() < 0.1 ? "short" : rid(), date: addD(TODAY, -45 + Math.floor(r() * 80)), time: pick(["09:00", "10:30", "23:30"]),
      name: pick(["", "Əliyeva Ayşən", str(1 + Math.floor(r() * 40))]), phone: pick(["", "+994501112233", "050 111 22 33"]), price: pick([0, 0, 40, 12.5, -5]), share: pick([0, 30]), status: hold ? "hold" : sold ? "wait" : pick(["wait", "done", "cancel", "noshow"]),
      holdUntil: hold ? pick([0, 1797490800000]) : 0, note: pick(["", "", "qeyd", str(r() < 0.1 ? 5000 : 30)]), settled: r() < 0.2, service: pick(["Ruqya", "Hicama", "Ruqya + Hicama"]), by: pick(["", UID, OTHER]), conf: r() < 0.5,
      dur: pick([30, 60, 90, 120]), created: hold ? "" : pick(["", addD(TODAY, -Math.floor(r() * 30))]), upd: pick([0, 1797400000000 + Math.floor(r() * 1e6)]) };
    if (r() < 0.3) { a._lane = 1; a._nl = 2; }
    st.appts.push(a);
  }
  return st;
}
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, kk) => { o[kk] = x[kk]; return o; }, {}) : x));   // the order of fields does not matter
const strip = (st) => JSON.parse(JSON.stringify(st, (k, v) => (k === "_lane" || k === "_nl" ? undefined : v)));

module.exports = async () => {
  // ---------- A. round trip, 60 random states ----------
  const CF = sandbox().CFIELDS;
  for (let seed = 1; seed <= 60; seed++) {
    const r = rng(seed), st = randState(r);
    const w = sandbox(); w.state = st; w.saveCache();
    const raw = w.__data["ruqya.cache.v1"]; check(raw && raw.length > 100, "seed " + seed + ": the copy is written");
    const rd = sandbox(); rd.localStorage.setItem("ruqya.cache.v1", raw); rd.state = blankState();
    check(rd.loadCache(UID) === true, "seed " + seed + ": the copy is read");
    const want = strip(st); want.appts = want.appts.filter((a) => a.date >= FROM);
    const got = JSON.parse(JSON.stringify(rd.state));
    CF.forEach((k) => {
      const a = canon(want[k]), b = canon(got[k]);
      if (want[k] === undefined) return;
      if (a !== b) { const i = [...a].findIndex((c, j) => c !== b[j]); throw new Error("FAIL: seed " + seed + ": «" + k + "» differs after the round trip near: " + a.slice(Math.max(0, i - 120), i + 80) + "\n  got: " + b.slice(Math.max(0, i - 120), i + 80)); }
    });
    check(rd.state.cacheFrom === FROM && rd.auth.loaded === true, "seed " + seed + ": the window of the copy is known");
  }

  // ---------- B. version marker: older code takes the compact copy for another person's ----------
  {
    const w = sandbox(); w.state = randState(rng(99)); w.saveCache(); const o = JSON.parse(w.__data["ruqya.cache.v1"]);
    // 174819f (and every version before 18.12 round 5): if(!o||!o.s||o.u!==uid||…) return false
    check(o.u !== UID, "a compact copy is not taken by the older code as its own (owner field " + o.u + ")");
    // the new code reads both older formats: 174819f (full rows, plain owner) and round 5 (compact rows, plain owner)
    const full = { u: UID, t: Date.now(), s: Object.assign({}, strip(w.state), { appts: strip(w.state).appts }) };
    const r1 = sandbox(); r1.localStorage.setItem("ruqya.cache.v1", JSON.stringify(full)); r1.state = blankState();
    check(r1.loadCache(UID) && r1.state.appts.length === full.s.appts.filter((a) => a.date >= FROM).length && canon(r1.state.appts) === canon(full.s.appts.filter((a) => a.date >= FROM)), "a copy of 174819f (full rows) is read as before");
    const r5 = sandbox(); o.u = UID; r5.localStorage.setItem("ruqya.cache.v1", JSON.stringify(o)); r5.state = blankState();
    check(r5.loadCache(UID) && canon(r5.state.appts) === canon(strip(w.state).appts.filter((a) => a.date >= FROM)), "a compact copy of round 5 (plain owner) is read");
  }

  // ---------- C. another person's copy ----------
  {
    const w = sandbox(); w.state = randState(rng(7)); w.saveCache();
    const rd = sandbox(); rd.localStorage.setItem("ruqya.cache.v1", w.__data["ruqya.cache.v1"]); rd.state = blankState(); rd.auth.user = { id: OTHER };
    check(rd.loadCache(OTHER) === false && rd.state.appts.length === 0, "another person's copy is never read");
    const legacy = JSON.parse(w.__data["ruqya.cache.v1"]); legacy.u = UID;
    const r2 = sandbox(); r2.localStorage.setItem("ruqya.cache.v1", JSON.stringify(legacy)); r2.state = blankState();
    check(r2.loadCache(OTHER) === false, "…in the older format either");
  }

  // ---------- D. storage full: the sign-in and a draft win ----------
  {
    const w = sandbox(60000); w.state = randState(rng(5)); w.saveCache();
    check(!!w.__data["ruqya.cache.v1"], "(the copy fits at first)");
    w.localStorage.setItem("ruqya.hist.v1", "x".repeat(60000 - JSON.stringify(w.__data).length - 200));
    const tok = "sb-x-auth-token", tv = "t".repeat(3000);
    w.sbStore.setItem(tok, tv);
    check(w.__data[tok] === tv && w.sbStore.getItem(tok) === tv, "the sign-in is written though the storage was full (the copy gives way)");
    // the copy cannot come back over the sign-in: a new copy that does not fit is cut or left out, the sign-in stays
    w.state.appts.forEach((a) => { a.note = "y".repeat(300); }); w.saveCache();
    check(w.__data[tok] === tv, "the sign-in stays after the next copy");
    // a draft with the copy gone and the patients' history filling the storage (it is refilled after the copy is dropped)
    const d = sandbox(30000); d.localStorage.setItem("ruqya.hist.v1", "h".repeat(29000));
    d.lsPut("ruqya.draft.v1", "d".repeat(2000));
    check(d.__data["ruqya.draft.v1"] === "d".repeat(2000), "a draft is written: the patients' history gives way too (it was lost)");
  }

  // ---------- E. a start with no internet at all ----------
  const CLOCK = "2026-12-17T07:00:00Z", D = TODAY;
  const db = L.seed(); db.appts = [];
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: D, time: "10:00", duration: 60, price: 40, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: "2026-12-15T08:00:00Z", updated_at: "2026-12-15T08:00:00Z" }, o); db.appts.push(r); return r; };
  mk({ name: "Bugünkü Pasiyent", phone: "050 111 22 33", time: "15:00" });
  mk({ name: "Keçən Həftə", phone: "050 222 33 44", date: "2026-12-12", status: "done", note: "uzun qeyd ".repeat(200) });
  mk({ name: "Satılan Xəstə", phone: "050 333 44 55", date: "2026-12-16", status: "cancel", follow: 3 });
  mk({ name: "Rezerv Adam", phone: "050 444 55 66", date: D, time: "18:00", status: "hold", reader_id: L.R2, hold_until: "2026-12-17T20:00:00Z", price: 0 });
  const s = await L.open(L.OWNER, { db, clock: CLOCK, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 });
    let ok = false; for (let i = 0; i < 80 && !ok; i++) { ok = await p.evaluate(() => !!localStorage.getItem("ruqya.cache.v1")); if (!ok) { await p.clock.fastForward(5000); await p.waitForTimeout(300); } }
    check(ok, "the offline copy is written");
    const cal = () => p.evaluate(() => (document.getElementById("cal") || document.getElementById("main")).innerText);
    const onlineCal = await cal();
    s.ctl.offline = true;
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
    const c1 = await cal();
    check(/Bugünkü Pasiyent/.test(c1) && /Rezerv Adam/.test(c1), "without internet the saved day is drawn (with the reserve): " + c1.replace(/\s+/g, " ").slice(0, 300));
    check(c1.replace(/\s+/g, " ") === onlineCal.replace(/\s+/g, " "), "the same day as with internet");
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(600);
    await L.goSec(p, "cweek"); await p.waitForTimeout(400);
    const stw = await p.evaluate(() => document.getElementById("main").innerText);
    check(/Uğurlu/.test(stw) && !s.errors.length, "statistics are drawn from the copy: " + stw.replace(/\s+/g, " ").slice(0, 200));
    // the copy covers last month (from the first Friday of the month before): its numbers are whole, no «incomplete» note
    await L.goSec(p, "month"); await p.waitForTimeout(400);
    const stm = await p.evaluate(() => ({ part: !!document.querySelector("#main .stpart"), t: document.getElementById("main").innerText }));
    check(!stm.part && /Uğurlu/.test(stm.t), "«Keçən ay» from the copy, no false «incomplete» note: " + stm.t.replace(/\s+/g, " ").slice(0, 200));
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(800);
    const pl = await p.evaluate(() => document.getElementById("main").innerText);
    check(/Keçən Həftə/.test(pl) && /Satılan Xəstə/.test(pl), "patients are listed without internet: " + pl.replace(/\s+/g, " ").slice(0, 300));
    // a booking typed without internet is kept as a draft
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    await p.fill("#f-line", "Oflayn Yazılan 050 777 88 99 18.12 11:00 Əli"); await p.waitForTimeout(250);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(2500);
    const boxes = await p.evaluate(() => [...document.querySelectorAll(".draftbox p")].map((e) => e.textContent));
    check(boxes.length === 1 && /Oflayn Yazılan/.test(boxes[0]), "the offline booking is kept as a draft: " + JSON.stringify(boxes));
    // the internet is back
    s.ctl.offline = false; await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(2500);
    await p.click('.draftbox:has-text("Oflayn Yazılan") [data-act="draft-open"]'); await p.waitForTimeout(500);
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(2000);
    check(s.db.appts.filter((a) => a.name === "Oflayn Yazılan").length === 1, "the draft is saved once");
    check(s.db.appts.length === 5, "nothing else was written: " + s.db.appts.length);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(800);
    const pl2 = await p.evaluate(() => document.getElementById("main").innerText);
    check((pl2.match(/Keçən Həftə/g) || []).length === 1 && (pl2.match(/Oflayn Yazılan/g) || []).length === 1, "each patient once after the sync: " + pl2.replace(/\s+/g, " ").slice(0, 300));
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(500);
    await L.goDay(p, D); await p.waitForTimeout(400); const c3 = await cal();
    check((c3.match(/Bugünkü Pasiyent/g) || []).length === 1 && (c3.match(/Rezerv Adam/g) || []).length === 1, "the day is not doubled after the sync: " + c3.replace(/\s+/g, " ").slice(0, 300));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
