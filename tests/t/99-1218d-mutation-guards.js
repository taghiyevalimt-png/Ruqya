// 18.12 (round 7, c3): mutation testing of the most critical functions (db, saveAppt and its checks, overlap / breaks /
// working hours, hold rules, ended / done, statistics, patient keys and phone cores, sync, offline copy). Each part below
// protects behaviour that some small change of the code (a «<» for «<=», a dropped condition…) broke while every
// existing test still passed. All on the current code; synthetic data only; the page clock is pinned.
const L = require("../lib");
const { check } = L;
const Z = "2026-12-17T06:00:00Z";   // Thursday 17.12.2026, 10:00 in Baku
const iso = (ms) => new Date(ms).toISOString(), NOW = +new Date(Z), D = 864e5;
const row = (o) => Object.assign({ id: L.uuid(), reader_id: L.R1, date: "2026-12-21", time: "12:00", duration: 60, name: "P", phone: "050 100 00 00", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: iso(NOW - 3 * D), updated_at: iso(NOW - 3 * D) }, o);
const ready = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); };
const errText = (p) => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
const sheetOpen = (p) => p.evaluate(() => { const s = document.getElementById("sheet"); return !!(s && s.querySelector("#f-name")); });
const closeSheet = async (p) => { if (await sheetOpen(p)) { await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(350); } };
// fill the booking form's fields directly (the one-line field is not used) and press «Yaz»
const fill = (p, v) => p.evaluate((v) => {
  const set = (id, x) => { const e = document.getElementById(id); if (!e) throw new Error("no #" + id);
    if (e.tagName === "SELECT" && ![...e.options].some((o) => o.value === String(x))) { const o = document.createElement("option"); o.value = String(x); o.textContent = String(x); e.appendChild(o); }
    e.value = String(x); e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); };
  if ("reader" in v) set("f-reader", v.reader);   // first: choosing a specialist puts his usual length into «Müddət»
  for (const k in v) if (k !== "reader") set("f-" + k, v[k]);
}, v);
const save = async (p) => { await p.waitForTimeout(700); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(500); return errText(p); };
const newBk = async (s, v) => { const p = s.page; await closeSheet(p); await p.click("#fab"); await p.locator("#f-name").waitFor({ state: "attached" }); await fill(p, v); return save(p); };
const editBk = async (s, id, v) => { const p = s.page; await closeSheet(p); const a = s.db.appts.find((x) => x.id === id); await L.goDay(p, a.date); await p.waitForTimeout(400);
  if (!(await p.$('#cal .ev[data-id="' + id + '"]'))) throw new Error("no block " + id + ": " + JSON.stringify(await p.evaluate(() => ({ d: (document.querySelector("#top .daynav .label") || {}).textContent, ev: [...document.querySelectorAll("#cal .ev")].map((e) => e.dataset.id + " " + e.textContent.slice(0, 30)) }))));
  await p.evaluate((id) => document.querySelector('#cal .ev[data-id="' + id + '"]').click(), id); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor({ state: "attached" }); await fill(p, v); return save(p); };
const has = (s, f) => s.db.appts.some(f);


// ---------- the offline copy's own code (saveCache / loadCache), run with a fake storage (as in 99-1218c-offline-cache) ----------
const fs = require("fs"), path = require("path"), vm = require("vm");
const CK = "ruqya.cache.v1", HK = "ruqya.hist.v1", FROM = "2026-10-25", TODAY = "2026-12-17";
function cacheCode() {
  const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  const pick = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return html.slice(i, j); };
  return [pick("var sbMem={},sbMemOnly={};", "var sb=window.supabase"), pick('var HK="ruqya.hist.v1";', "function histKeep"), pick("function lsPut(", "function placeVal"), pick('var CK="ruqya.cache.v1"', "/* A phone left on a desk")].join("\n");
}
function addD(d, n) { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function box(quota) {
  const data = {}, used = () => Object.keys(data).reduce((n, k) => n + k.length + data[k].length, 0);
  const ls = { getItem: (k) => (k in data ? data[k] : null), removeItem: (k) => { delete data[k]; },
    setItem: (k, v) => { v = String(v); const was = k in data ? k.length + data[k].length : 0; if (quota && used() - was + k.length + v.length > quota) { const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; } data[k] = v; } };
  const ctx = { localStorage: ls, document: { addEventListener() {}, hidden: false }, window: {}, Date, JSON, Math, Object, Array, String, isNaN,
    auth: { user: { id: L.OWNER }, loaded: true, provisional: false }, state: {}, pending: 0, lastFull: Date.now(), dataGen: 0, today: TODAY,
    specMe: () => false, pendingMe: () => false, mineOnly: () => true, myProds: () => [], winFrom: () => FROM, addDays: addD };
  vm.createContext(ctx); vm.runInContext(cacheCode(), ctx); ctx.__data = data; return ctx;
}
function cState(n, from) {
  const st = { blocks: [], hasBlocks: true, regHide: {}, grants: {}, wants: {}, hasPriv: false, hasConf: false, statEdits: [], readers: [{ id: L.R1, name: "Əli", color: "", price: 0, share: 0, archived: false }, { id: L.R2, name: "İlkin", color: "", price: 0, share: 0, archived: false }],
    appts: [], expenses: [{ id: "x1", date: TODAY }], staff: { [L.OWNER]: "Admin" }, breaks: [{ id: "b1", title: "N", start: "13:00", end: "14:00", rid: "", days: null, from: "", to: "", skip: null, mday: null }], products: [], catalog: [], shares: {}, svcPct: {}, roles: {}, roleSet: {}, presets: null, hasBrkReader: true };
  for (let i = 0; i < n; i++) st.appts.push({ sold: false, fol: 0, place: "ofis", id: "id-" + i, readerId: i % 2 ? L.R2 : L.R1, date: addD(from || FROM, i % 60), time: "10:00", name: "Pasiyent " + i, phone: "050 111 22 " + String(i).padStart(2, "0"), price: 0, share: 0, status: "wait", holdUntil: 0, note: "qeyd ".repeat(10), settled: false, service: "Ruqya", by: L.AGENT, conf: false, dur: 60, created: TODAY, upd: 1 });
  return st;
}
function cacheChecks() {
  let w;
  // K1 / K2: only a copy the server confirmed is written — not while a change is unsaved or on its way
  w = box(); w.state = cState(20); w.dirty = true; w.saveCache();
  check(!w.__data[CK], "F1 no copy is written while a change is not saved (dirty)");
  w.dirty = false; w.pending = 1; w.saveCache();
  check(!w.__data[CK], "F2 no copy is written while a save is on its way");
  w.pending = 0; w.saveCache();
  check(!!w.__data[CK] && JSON.parse(w.__data[CK]).u === "c2:" + L.OWNER, "F3 then it is written, marked with the format (c2:<user>): " + String(w.__data[CK]).slice(0, 60));
  // K5: the same data is not written again — except once a day (the copy is only read when younger than 7 days)
  delete w.__data[CK]; w.saveCache();
  check(!w.__data[CK], "F4 the same data is not written again");
  w.lastFull = Date.now() + 2 * D; w.saveCache();
  check(!!w.__data[CK], "F5 …but it is renewed once a day");
  // K3: a specialist's phone keeps only his own sessions, a person without a role keeps none (and no money lists)
  w = box(); w.state = cState(20); w.specMe = () => true; w.mineOnly = (rid) => rid === L.R1; w.saveCache();
  let o = JSON.parse(w.__data[CK]);
  check(o.s.appts.length === 10 && o.s.expenses.length === 0, "F6 a specialist's copy holds only his 10 sessions and no money lists: " + o.s.appts.length);
  w = box(); w.state = cState(20); w.pendingMe = () => true; w.saveCache(); o = JSON.parse(w.__data[CK]);
  check(o.s.appts.length === 0, "F7 a person without a role keeps no sessions");
  // K4: days before the window are not written
  w = box(); w.state = cState(20, addD(FROM, -10)); w.saveCache(); o = JSON.parse(w.__data[CK]);
  check(o.s.appts.length === 10 && o.s.appts.every((a) => a.date >= FROM), "F8 the older days read back in Statistika are not written: " + o.s.appts.length);
  // K7: no room — the patients' history gives way first
  const size = (st) => { const b = box(); b.state = st; b.saveCache(); return CK.length + b.__data[CK].length; };
  const S30 = size(cState(30));
  w = box(S30 + 5000); w.localStorage.setItem(HK, "h".repeat(10000)); w.state = cState(30); w.saveCache();
  check(!!w.__data[CK] && !w.__data[HK], "F9 with no room the history gives way and the copy is written whole");
  // K6 / K10: still no room — the past days give way: the copy keeps the last week and what is ahead, marked «cf»
  const big = () => cState(60, addD(TODAY, -40)), S60 = size(big());
  const cut = (() => { const st = big(); st.appts = st.appts.filter((a) => a.date >= addD(TODAY, -7)); return size(st); })();
  check(cut + 500 < S60, "(the cut copy is smaller: " + cut + " < " + S60 + ")");
  w = box(cut + 300); w.state = big(); w.saveCache();
  o = w.__data[CK] && JSON.parse(w.__data[CK]);
  check(o && o.s.cf === addD(TODAY, -7) && o.s.appts.every((a) => a.date >= o.s.cf), "F10 a copy too big keeps the last week and what is ahead (cf): " + (o ? o.s.cf + " " + o.s.appts.length : "none"));
  let r = box(); r.localStorage.setItem(CK, w.__data[CK]); r.state = { appts: [], readers: [], staff: {}, breaks: [], expenses: [], products: [] };
  check(r.loadCache(L.OWNER) === true && r.state.cacheFrom === addD(TODAY, -7), "F11 such a copy says from which day it holds the data: " + r.state.cacheFrom);
  // K16: when not even that fits, the old copy is removed (not left as if current)
  w = box(cut - 300); w.localStorage.setItem(CK, JSON.stringify({ u: "c2:" + L.OWNER, t: Date.now(), s: { appts: [], readers: [] } })); w.state = big(); w.saveCache();
  check(!w.__data[CK], "F12 a copy that does not fit at all removes the older one");
  // loadCache: K8 the compact copy is read; K9 up to 7 days; K12 nothing before the window; K13 old breaks wait; K14 no rewrite of the same data
  const good = (() => { const b = box(); b.state = cState(20); b.saveCache(); return b.__data[CK]; })();
  const load = (raw) => { const b = box(); b.localStorage.setItem(CK, raw); b.state = { appts: [], readers: [], staff: {}, breaks: [], expenses: [], products: [], presets: null }; return { ok: b.loadCache(L.OWNER), b }; };
  check(load(good).ok === true, "F13 the compact copy (c2:) is read");
  const aged = (ms) => { const x = JSON.parse(good); x.t = Date.now() - ms; return JSON.stringify(x); };
  check(load(aged(6.9 * D)).ok === true && load(aged(7.1 * D)).ok === false, "F14 a copy is read up to 7 days old, not older");
  const old = JSON.parse(good); old.s.appts.push({ id: "old-1", date: addD(FROM, -1), time: "10:00", readerId: L.R1, name: "Kohne" });
  const lo = load(JSON.stringify(old));
  check(lo.ok && !lo.b.state.appts.some((a) => a.id === "old-1"), "F15 a day before the window in a copy is not drawn");
  const nb = JSON.parse(good); delete nb.s.hasBrkReader; const lb = load(JSON.stringify(nb));
  check(lb.ok && lb.b.state.breaks.length === 0, "F16 a copy from before per-specialist breaks shows no breaks until the fresh load");
  const l2 = load(good); delete l2.b.__data[CK]; l2.b.lastFull = JSON.parse(good).t; l2.b.saveCache();
  check(!l2.b.__data[CK], "F17 the fresh load bringing the same data does not write the copy again");
}

module.exports = async () => {
  const want = (x) => !process.env.ONLY_PART || process.env.ONLY_PART.indexOf(x) >= 0;   // for working on one part
  // ---------- A. the booking form: overlap, breaks, working hours, day edges, warnings (saveAppt / overlap / inBreak / inWork) ----------
  if (want("A")) {
    const d = "2026-12-21", wd = 1;   // Monday
    const db = L.seed();
    const X = row({ name: "Bir Xeste", phone: "050 111 11 19", time: "12:00" });
    const S = row({ name: "Satis Xeste", phone: "050 111 11 12", time: "15:00", status: "cancel", follow: 3 });   // «Satış edildi»: frees its time
    const Y = row({ reader_id: L.R2, name: "Iki Xeste", phone: "050 111 11 13", time: "09:00" });
    const Z2 = row({ reader_id: L.R2, name: "Uc Xeste", phone: "050 111 11 14", time: "10:00" });
    const R2b = row({ reader_id: L.R2, name: "Dord Xeste", phone: "050 111 11 15", time: "17:00" });
    const XX = row({ date: "2026-12-22", time: "10:00", name: "Bir Xeste", phone: "050 111 11 19" });   // the same patient again next day
    const PAST = row({ date: "2026-12-15", time: "10:00", name: "Kecmis Xeste", phone: "050 111 11 16" });   // over already
    const CAN = row({ date: "2026-12-28", time: "10:00", name: "Legv Xeste", phone: "050 111 11 17", status: "cancel" });
    const SHORT = row({ date: "2026-12-28", time: "12:00", name: "Qisa Nomre", phone: "412 34 56" });   // a 7-digit city number
    // numbers ahead in one form, typed again in another (phoneCore): each must be found as «the same number»
    const FORMS = [["050 333 44 01", "0994 50 333 44 01"], ["050 333 44 02", "8 050 333 44 02"], ["+7 912 345 67 01", "8 912 345 67 01"], ["+7 912 345 67 02", "912 345 67 02"], ["050 333 44 04", "994 50 333 44 04"]];
    const FR = FORMS.map((f, i) => row({ date: "2026-12-29", time: String(10 + i) + ":00", name: "Forma " + i, phone: f[0] }));
    db.appts = [X, S, Y, Z2, R2b, XX, PAST, CAN, SHORT].concat(FR);
    // İlkin (R2) has a break 13:00–14:00 that day; Əli (R1) works 08:00–20:00 on Mondays
    db.breaks = [{ id: L.uuid(), title: "Nahar", start_time: "13:00:00", end_time: "14:00:00", reader_id: L.R2, days: null, date_from: d, date_to: d, skip: null, mday: null }];
    db.app_settings = [{ id: "work", value: { r: { [L.R1]: { [wd]: ["08:00", "20:00"] } } } }];
    const s = await L.open(L.OWNER, { db, clock: Z });
    try {
      const p = s.page; await ready(p);
      const base = { date: d, dur: 60 };
      let e;
      // O1 / O2: back to back is not an overlap (ends 12:00 → starts 12:00; starts 13:00 where the other ends)
      e = await newBk(s, { ...base, reader: L.R1, time: "11:00", name: "Once Gelen", phone: "050 222 00 01" });
      check(!e && has(s, (a) => a.name === "Once Gelen"), "A1 a booking ending when another starts is saved: " + e);
      e = await newBk(s, { ...base, reader: L.R1, time: "13:00", name: "Sonra Gelen", phone: "050 222 00 02" });
      check(!e && has(s, (a) => a.name === "Sonra Gelen"), "A2 a booking starting when another ends is saved: " + e);
      // a real overlap is refused, nothing written
      e = await newBk(s, { ...base, reader: L.R1, time: "12:30", dur: 30, name: "Ust Uste", phone: "050 222 00 03" });
      check(/məşğuldur/.test(e) && !has(s, (a) => a.name === "Ust Uste"), "A3 an overlap is refused: " + e);
      // O3: a «Satış edildi» row does not hold its time
      e = await newBk(s, { ...base, reader: L.R1, time: "15:00", name: "Satis Yerine", phone: "050 222 00 04" });
      check(!e && has(s, (a) => a.name === "Satis Yerine"), "A4 the time of a «Satış edildi» row is free: " + e);
      // O6: another specialist's booking does not take this one's time
      e = await newBk(s, { ...base, reader: L.R1, time: "17:00", name: "Basqa Mutexessis", phone: "050 222 00 05" });
      check(!e && has(s, (a) => a.name === "Basqa Mutexessis"), "A5 İlkin's 17:00 does not block Əli's 17:00: " + e);
      // O5: the new booking's own length is used (16:00 + 60 min ends at 17:00, İlkin's next is at 17:00)
      e = await newBk(s, { ...base, reader: L.R2, time: "16:00", name: "Uzunluq Yoxla", phone: "050 222 00 06" });
      check(!e && has(s, (a) => a.name === "Uzunluq Yoxla"), "A6 16:00 for 60 min fits before 17:00: " + e);
      // B1 / B2: a break 13:00–14:00 of İlkin: 12:00–13:00 and 14:00 fit; 13:30 is refused; Əli is not in İlkin's break
      e = await newBk(s, { ...base, reader: L.R2, time: "14:00", name: "Fasile Sonu", phone: "050 222 00 07" });
      check(!e && has(s, (a) => a.name === "Fasile Sonu"), "A7 a booking starting when the break ends is saved: " + e);
      e = await newBk(s, { ...base, reader: L.R2, time: "13:30", dur: 30, name: "Fasile Ici", phone: "050 222 00 08" });
      check(/fasilədir/.test(e) && !has(s, (a) => a.name === "Fasile Ici"), "A8 a booking inside the break is refused: " + e);
      e = await newBk(s, { ...base, reader: L.R1, time: "14:00", name: "Basqasinin Fasilesi", phone: "050 222 00 09" });
      check(!e && has(s, (a) => a.name === "Basqasinin Fasilesi"), "A9 İlkin's break does not stop Əli: " + e);
      // S1 / S2 / S3: the day's edges and the shortest session
      e = await newBk(s, { ...base, reader: L.R2, time: "22:30", dur: 90, name: "Gece Sonu", phone: "050 222 00 10" });
      check(!e && has(s, (a) => a.name === "Gece Sonu"), "A10 a session ending at 00:00 is saved: " + e);
      e = await newBk(s, { ...base, reader: L.R2, time: "08:00", dur: 30, name: "Seher Basi", phone: "050 222 00 11" });
      check(!e && has(s, (a) => a.name === "Seher Basi" && a.duration === 30), "A11 08:00 for 30 min (the shortest) is saved: " + e);
      e = await newBk(s, { ...base, reader: L.R2, time: "22:45", dur: 90, name: "Gece Kecir", phone: "050 222 00 12" });
      check(/08:00 ilə 00:00/.test(e) && !has(s, (a) => a.name === "Gece Kecir"), "A12 past 00:00 is refused: " + e);
      // W1 / W2: Əli works 08:00–20:00 — 19:00–20:00 and 08:00 are inside; 19:30–20:30 asks for a second tap
      e = await newBk(s, { ...base, reader: L.R1, time: "19:00", name: "Is Sonu", phone: "050 222 00 13" });
      check(!e && has(s, (a) => a.name === "Is Sonu"), "A13 a session ending when the work ends is saved: " + e);
      e = await newBk(s, { ...base, reader: L.R1, time: "08:00", name: "Is Basi", phone: "050 222 00 14" });
      check(!e && has(s, (a) => a.name === "Is Basi"), "A14 a session starting when the work starts is saved: " + e);
      e = await newBk(s, { ...base, reader: L.R1, time: "20:00", name: "Is Xarici", phone: "050 222 00 15" });
      check(/işləmir/.test(e) && !has(s, (a) => a.name === "Is Xarici"), "A15 outside the hours: a warning first: " + e);
      // S9: the second tap passes only for the SAME time — another time outside the hours warns again
      await fill(p, { time: "21:00" }); e = await save(p);
      check(/işləmir/.test(e) && !has(s, (a) => a.name === "Is Xarici"), "A16 a second tap with another time outside the hours warns again: " + e);
      e = await save(p);
      check(!e && has(s, (a) => a.name === "Is Xarici" && a.time === "21:00"), "A17 …and the next tap with that time saves: " + e);
      // DU / S12: a number with a booking ahead warns; the second tap with ANOTHER number warns again for that one
      e = await newBk(s, { ...base, reader: L.R2, time: "18:30", name: "Tekrar Nomre", phone: "+994 50 111 11 19" });
      check(/artıq qəbul var/.test(e), "A18 a number with a booking ahead (another form of it) warns: " + e);
      await fill(p, { phone: "050 111 11 13" }); e = await save(p);
      check(/artıq qəbul var/.test(e) && !has(s, (a) => a.name === "Tekrar Nomre"), "A19 another number with a booking ahead warns again: " + e);
      // a number whose only booking is already over / a «Satış edildi» / cancelled: no warning
      e = await newBk(s, { ...base, reader: L.R2, time: "19:30", dur: 30, name: "Satis Nomre", phone: "050 111 11 12" });
      check(!e && has(s, (a) => a.name === "Satis Nomre"), "A20 a number whose only row is «Satış edildi» does not warn: " + e);
      // DU: a number whose booking is over or cancelled does not warn; since 28.12 a 7-digit number is no number
      e = await newBk(s, { ...base, reader: L.R2, time: "20:00", dur: 30, name: "Kecmis Nomre", phone: "050 111 11 16" });
      check(!e && has(s, (a) => a.name === "Kecmis Nomre"), "A26 a number whose only booking is over does not warn: " + e);
      e = await newBk(s, { ...base, reader: L.R2, time: "20:30", dur: 30, name: "Legv Nomre", phone: "050 111 11 17" });
      check(!e && has(s, (a) => a.name === "Legv Nomre"), "A27 a number whose only booking is cancelled does not warn: " + e);
      e = await newBk(s, { ...base, reader: L.R2, time: "21:00", dur: 30, name: "Qisa Tekrar", phone: "412-34-56" });
      check(/əsl nömrəyə oxşamır/.test(e) && !has(s, (a) => a.name === "Qisa Tekrar"), "A28 a 7-digit number is refused: " + e);
            for (let i = 0; i < FORMS.length; i++) {
        e = await newBk(s, { ...base, reader: L.R2, time: "21:30", dur: 30, name: "Forma Yeni " + i, phone: FORMS[i][1] });
        check(/artıq qəbul var/.test(e), "A29 «" + FORMS[i][1] + "» is the number «" + FORMS[i][0] + "» (a booking ahead): " + e);
      }
            // O4 / S4: editing a booking — its own time is no clash; a longer session that reaches the next one is refused
      e = await editBk(s, X.id, { time: "12:15", dur: 45 });
      check(!e && s.db.appts.find((a) => a.id === X.id).time === "12:15", "A21 a booking moved inside its own time is saved (its patient's other booking ahead is no «duplicate» warning on an edit): " + e);
      e = await editBk(s, Y.id, { dur: 90 });
      check(/məşğuldur/.test(e) && s.db.appts.find((a) => a.id === Y.id).duration === 60, "A22 a longer session reaching the next one is refused: " + e);
      // S13: a change of the length alone sends the whole slot (specialist, day, time, length)
      await closeSheet(p);
      const sent = []; p.on("request", (q) => { if (q.method() === "PATCH" && /\/rest\/v1\/appts/.test(q.url())) sent.push(q.postData() || ""); });
      e = await editBk(s, Z2.id, { dur: 30 });
      const pt = sent.join(" ");
      check(!e && s.db.appts.find((a) => a.id === Z2.id).duration === 30, "A23 the shorter session is saved: " + e);
      check(/reader_id/.test(pt) && /time/.test(pt) && /date/.test(pt), "A24 a new length is sent with the whole slot: " + pt.slice(0, 300));
      // S10: only the name corrected (same number) — no «another patient» warning
      e = await editBk(s, R2b.id, { name: "Dord Xeste Duzelis" });
      check(!e && s.db.appts.find((a) => a.id === R2b.id).name === "Dord Xeste Duzelis", "A25 a corrected name alone saves at once: " + e);
      check(!s.errors.length, "A: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---------- B. reserves (hold rules in saveAppt) ----------
  if (want("B")) {
    const db = L.seed();
    const hold = (o) => row(Object.assign({ status: "hold", created_by: L.OWNER }, o));
    const HL = hold({ date: "2026-12-23", time: "12:00", name: "Rezerv Canli", phone: "050 333 00 01", hold_until: iso(NOW + 3 * D) });
    const BL = row({ date: "2026-12-23", time: "15:00", name: "Blok Xeste", phone: "050 333 00 02" });
    const HX = hold({ date: "2026-12-24", time: "12:00", name: "Rezerv Bitib", phone: "050 333 00 03", hold_until: iso(NOW - 3600e3) });
    const H2 = hold({ reader_id: L.R2, date: "2026-12-26", time: "12:00", name: "Rezerv Iki", phone: "050 333 00 04", hold_until: iso(NOW + 2 * D) });
    const H3 = hold({ reader_id: L.R2, date: "2026-12-27", time: "12:00", name: "Rezerv Uc", phone: "050 333 00 05", hold_until: iso(NOW + 5 * D) });
    db.appts = [HL, BL, HX, H2, H3];
    const s = await L.open(L.OWNER, { db, clock: Z });
    try {
      const p = s.page; await ready(p);
      const A = (id) => s.db.appts.find((a) => a.id === id);
      let e;
      // S5: a standing reserve moved onto another booking is refused like a booking
      e = await editBk(s, HL.id, { time: "15:00" });
      check(/məşğuldur/.test(e) && A(HL.id).time === "12:00", "B1 a standing reserve moved onto a booking is refused: " + e);
      // S6: a run-out reserve can still get a note (its time is not changed)
      await closeSheet(p); await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
      await p.click('#plist .card.hold:has-text("Rezerv Bitib") [data-act="view-appt"]'); await p.waitForTimeout(600); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor({ state: "attached" });
      await fill(p, { note: "zeng etdi" }); e = await save(p);
      check(!e && A(HX.id).note === "zeng etdi", "B2 a note on a run-out reserve is saved: " + e);
      await closeSheet(p); await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
      // S7: moved nearer, it ends a day before the session (Baku 22.12 12:00 → 21.12 12:00 Baku = 08:00Z)
      e = await editBk(s, H3.id, { date: "2026-12-22" });
      check(!e && A(H3.id).date === "2026-12-22" && +new Date(A(H3.id).hold_until) === +new Date("2026-12-21T08:00:00Z"), "B3 a reserve moved nearer ends 24 h before the session: " + e + " " + A(H3.id).hold_until);
      // S8: moved so near that less than an hour of reserve would be left — refused
      e = await editBk(s, H2.id, { date: "2026-12-18", time: "10:30" });
      check(/rezerv olmur/.test(e) && A(H2.id).date === "2026-12-26", "B4 a reserve moved to 24.5 h ahead is refused: " + e);
      check(!s.errors.length, "B: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---------- E. two phones at once: the edit form sends only what was changed here (saveAppt: orig, ch2) ----------
  if (want("E")) {
    const db = L.seed();
    const K = row({ date: "2026-12-22", time: "11:00", name: "Konkurent", phone: "050 444 00 01" });
    db.appts = [K];
    const s = await L.open(L.OWNER, { db, rt: true, clock: Z });
    try {
      const p = s.page; await ready(p);
      for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
      const A = () => s.db.appts.find((a) => a.id === K.id);
      const there = async (ch) => { Object.assign(A(), ch, { updated_at: new Date(Date.now() + 1000).toISOString() }); s.ctl.rt("UPDATE", "appts", { ...A() }, { id: K.id }); await p.waitForTimeout(600); };
      const openEdit = async () => { await closeSheet(p); await L.goDay(p, "2026-12-22"); await p.waitForTimeout(300); await p.evaluate((id) => document.querySelector('#cal .ev[data-id="' + id + '"]').click(), K.id); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor({ state: "attached" }); };
      let e;
      // S14 / S20: the name changed on the other phone, the note here — the other phone's name stays
      await openEdit(); await there({ name: "Konkurent Yeni" });
      await fill(p, { note: "menim qeydim" }); e = await save(p);
      check(!e && A().note === "menim qeydim" && A().name === "Konkurent Yeni", "E1 a field changed only on the other phone is not overwritten: " + e + " " + JSON.stringify([A().name, A().note]));
      // S15: both phones made the same change — nothing to warn about
      await openEdit(); await there({ note: "ortaq" });
      await fill(p, { note: "ortaq" }); e = await save(p);
      check(!e, "E2 the same change on both phones is no conflict: " + e);
      // a real conflict still warns and writes nothing until the second tap
      await openEdit(); await there({ phone: "050 444 00 09" });
      await fill(p, { phone: "050 444 00 08" }); e = await save(p);
      check(/indicə başqası dəyişdi/.test(e) && A().phone === "050 444 00 09", "E3 a field changed on both phones differently warns first: " + e);
      check(!s.errors.length, "E: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---------- D. a save that fails, a delete waiting for «Geri al», the calendar filter (db / saveAppt / refreshNow) ----------
  if (want("D")) {
    const db = L.seed();
    const G = row({ date: "2026-12-22", time: "09:00", name: "Silinecek", phone: "050 555 00 01" });
    const G2 = row({ date: "2026-12-22", time: "17:00", name: "Yox Olan", phone: "050 555 00 04" });
    const G3 = row({ date: "2026-12-22", time: "19:00", name: "Kohne Ad", phone: "050 555 00 05" });
    const G4 = row({ date: "2026-12-22", time: "21:00", name: "Exo Silinen", phone: "050 555 00 09" });
    const G5 = row({ date: "2026-12-22", time: "22:00", name: "Canli Bir", phone: "050 555 00 10" });
    db.appts = [G, G2, G3, G4, G5];
    const s = await L.open(L.OWNER, { db, rt: true, clock: Z, init: [(r1) => { if (!sessionStorage.getItem("selset")) { localStorage.setItem("ruqya.sel", JSON.stringify([r1])); sessionStorage.setItem("selset", "1"); } }, L.R1] });
    try {
      const p = s.page; await ready(p);
      for (let i = 0; i < 40 && !s.ctl.rtJoined; i++) await p.waitForTimeout(250);
      const evs = () => p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => e.textContent).join(" | "));
      // S16: the calendar showed only Əli; a booking for İlkin adds him — both = everybody, so the filter is cleared
      let e = await newBk(s, { reader: L.R2, date: "2026-12-22", time: "12:00", dur: 60, name: "Filtr Xeste", phone: "050 555 00 02" });
      const sel = await p.evaluate(() => localStorage.getItem("ruqya.sel"));
      check(!e && sel === "[]", "D1 a booking for the only hidden specialist clears the filter (everybody shown): " + e + " " + sel);
      // R6: a deleted booking waiting for «Geri al» does not come back with a full reload in those seconds
      await L.goDay(p, "2026-12-22"); await p.waitForTimeout(300);
      await p.evaluate((id) => document.querySelector('#cal .ev[data-id="' + id + '"]').click(), G.id);
      await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(300);
      check(s.db.appts.some((a) => a.id === G.id), "(the delete waits for «Geri al»)");
      const n0 = s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts/.test(l)).length;
      s.ctl.rt("UPDATE", "staff", {}, {});   // a change the app cannot apply by itself: it reloads everything
      for (let i = 0; i < 20 && s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts/.test(l)).length === n0; i++) await p.waitForTimeout(100);
      await p.waitForTimeout(500);
      check(s.ctl.log.filter((l) => /^GET \/rest\/v1\/appts/.test(l)).length > n0, "(a full reload happened)");
      check(!/Silinecek/.test(await evs()), "D2 the deleted booking stays off the calendar through a reload: " + (await evs()));
      // S18: a booking that failed to save, opened again from its draft and saved, leaves no draft notice
      await closeSheet(p);
      for (let i = 0; i < 80 && s.db.appts.some((a) => a.id === G.id); i++) await p.waitForTimeout(100);
      check(!s.db.appts.some((a) => a.id === G.id), "(the delete went after its «Geri al» time)");
      s.ctl.failWrite = "net";
      e = await newBk(s, { reader: L.R1, date: "2026-12-22", time: "15:00", dur: 60, name: "Qaralama Xeste", phone: "050 555 00 03" });
      await p.waitForTimeout(800);
      check(!s.db.appts.some((a) => a.name === "Qaralama Xeste"), "(the first try did not reach the server)");
      const b1 = await p.evaluate(() => document.body.innerText);
      check(/Serverlə əlaqə yoxdur/.test(b1), "(the «not saved» warning is up): " + b1.slice(0, 300));
      await p.click('[data-act="draft-open"]'); await p.locator("#f-name").waitFor({ state: "attached" });
      e = await save(p); await p.waitForTimeout(800);
      const left = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem("ruqya.draft.v1") || "[]").length; } catch (x) { return -1; } });
      check(!e && s.db.appts.some((a) => a.name === "Qaralama Xeste") && left === 0 && !(await p.$(".draftbox")), "D3 the draft is gone once it was saved: " + e + " drafts " + left);
      // S18: a form whose typing was kept as a draft when the app went to the background, then saved: no draft is left
      await closeSheet(p); await p.click("#fab"); await p.locator("#f-name").waitFor({ state: "attached" });
      await fill(p, { reader: L.R1, date: "2026-12-22", time: "16:00", dur: 60, name: "Fonda Yazilan", phone: "050 555 00 11" });
      const vis = (h) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, h);
      await vis(true); await vis(false);
      check(/Fonda Yazilan/.test(await p.evaluate(() => localStorage.getItem("ruqya.draft.v1") || "")), "(the typing was kept when the app went to the background)");
      e = await save(p); await p.waitForTimeout(500);
      check(!e && s.db.appts.some((a) => a.name === "Fonda Yazilan") && !/Fonda Yazilan/.test(await p.evaluate(() => localStorage.getItem("ruqya.draft.v1") || "")), "D3b the saved form leaves no draft behind: " + e);
      // R9: once a full load succeeded, the «not saved» state ends (the retry says «Əlaqə bərpa olundu» and the warning goes)
      await p.clock.fastForward(21000); await p.waitForTimeout(1500);
      const b2 = await p.evaluate(() => document.body.innerText);
      check(!/Serverlə əlaqə yoxdur/.test(b2), "D5 the «not saved» warning ends after the next good load: " + b2.slice(0, 200));
      // D4: a change of a booking deleted meanwhile on the server (no row comes back) is not «saved»: the screen goes back
      // and what was typed is kept as a draft
      await L.goDay(p, "2026-12-22"); await p.waitForTimeout(300);
      await p.evaluate((id) => document.querySelector('#cal .ev[data-id="' + id + '"]').click(), G2.id);
      await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor({ state: "attached" });
      s.db.appts = s.db.appts.filter((a) => a.id !== G2.id);   // deleted on another phone, no live message came
      await fill(p, { note: "itmesin" }); e = await save(p); await p.waitForTimeout(1200);
      const dr = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem("ruqya.draft.v1") || "[]").map((d) => d.v && d.v.note); } catch (x) { return []; } });
      const body = await p.evaluate(() => document.body.innerText);
      check(dr.indexOf("itmesin") >= 0 && /artıq yoxdur/.test(body), "D4 a change of a booking gone from the server keeps the typing as a draft: " + JSON.stringify(dr));
      await closeSheet(p);
      // D10 / R2: a full load that was on its way while a change was made and answered here brings the older copy — it is
      // thrown away and loaded again (the calendar does not go back to the old name)
      const gate = { on: true, hit: false, go: null };
      const snap = JSON.stringify(s.db.appts);
      await s.context.route("**/rest/v1/appts?**", async (route, q) => {
        if (gate.on && q.method() === "GET" && /select=\*/.test(q.url()) && /date=gte/.test(q.url())) { gate.on = false; gate.hit = true; await new Promise((r) => (gate.go = r)); return route.fulfill({ status: 200, contentType: "application/json", body: snap }); }
        return route.fallback();
      });
      s.ctl.rt("UPDATE", "staff", {}, {});
      for (let i = 0; i < 40 && !gate.hit; i++) await p.waitForTimeout(100);
      check(gate.hit, "(the full load is held)");
      e = await editBk(s, G3.id, { name: "Yeni Ad" }); await p.waitForTimeout(600);
      check(!e && s.db.appts.find((a) => a.id === G3.id).name === "Yeni Ad", "(the change is saved) " + e);
      gate.go(); await p.waitForTimeout(2500);
      const ev3 = await evs();
      check(/Yeni Ad/.test(ev3) && !/Kohne Ad/.test(ev3), "D6 an older full copy that arrived after a change here does not put the old name back: " + ev3);
      // R5: the server's copy with the same number of rows but a changed name shows in «Pasiyentlər» (the kept list is renewed)
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(600);
      s.db.appts.find((a) => a.id === G3.id).name = "Serverde Deyisdi";
      s.ctl.rt("UPDATE", "staff", {}, {}); await p.waitForTimeout(2000);
      const pl = await p.evaluate(() => (document.getElementById("plist") || document.body).innerText);
      check(/Serverde Deyisdi/.test(pl), "D7 a full load with a renamed patient (same row count) shows the new name in the list: " + pl.slice(0, 300));
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
      // D6 (code): a save that was answered is not taken back 40 s later by the «no answer» guard
      e = await newBk(s, { reader: L.R2, date: "2026-12-22", time: "10:00", dur: 60, name: "Qirx Saniye", phone: "050 555 00 06" });
      check(!e && s.db.appts.some((a) => a.name === "Qirx Saniye"), "(saved) " + e);
      await p.clock.fastForward(45000); await p.waitForTimeout(1000);
      const b3 = await p.evaluate(() => document.body.innerText), dr3 = await p.evaluate(() => localStorage.getItem("ruqya.draft.v1") || "");
      check(!/Serverlə əlaqə yoxdur/.test(b3) && !/Qirx Saniye/.test(dr3) && /Qirx Saniye/.test(await evs()), "D8 an answered save stays saved after 40 s (no «no answer» take-back): " + b3.slice(0, 200));
      // D11: a write refused because the sign-in ran out (401) is taken back and kept as a draft, like any refused write
      await closeSheet(p);
      s.ctl.failWrite = { status: 401, body: { code: "PGRST301", message: "JWT expired" } };
      e = await newBk(s, { reader: L.R2, date: "2026-12-22", time: "20:00", dur: 60, name: "Giris Bitdi", phone: "050 555 00 07" });
      await p.waitForTimeout(1500);
      const dr4 = await p.evaluate(() => localStorage.getItem("ruqya.draft.v1") || "");
      check(/Giris Bitdi/.test(dr4) && !/Giris Bitdi/.test(await evs()), "D9 a write refused with 401 leaves no booking on the screen and keeps a draft: " + dr4.slice(0, 200));
      // D8: a booking put on the time of one just deleted waits for the delete's ANSWER (the server checks the time against what
      // it has); the delete answers slowly here
      const del = { wait: true };
      await s.context.route("**/rest/v1/appts?**", async (route, q) => { if (del.wait && q.method() === "DELETE") { await new Promise((r) => setTimeout(r, 1500)); } return route.fallback(); });
      const QS = s.db.appts.find((a) => a.name === "Qirx Saniye");
      await closeSheet(p); await L.goDay(p, "2026-12-22"); await p.waitForTimeout(300);
      await p.evaluate((id) => document.querySelector('#cal .ev[data-id="' + id + '"]').click(), QS.id);
      await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(600);   // 31.12: sooner at the same place is the second touch of a double tap
      s.ctl.log.length = 0;
      e = await newBk(s, { reader: L.R2, date: "2026-12-22", time: "10:00", dur: 60, name: "Yerine Gelen", phone: "050 555 00 08" });
      await p.waitForTimeout(2500);
      const lg = s.ctl.log.filter((l) => !/^GET/.test(l)), iD = lg.findIndex((l) => /^DELETE \/rest\/v1\/appts/.test(l)), iP = lg.findIndex((l) => /^POST \/rest\/v1\/appts/.test(l));
      check(!e && iD >= 0 && iP > iD && s.db.appts.some((a) => a.name === "Yerine Gelen") && !s.db.appts.some((a) => a.id === QS.id), "D10 the new booking reaches the server after the delete was answered: " + e + " " + lg.join(" | "));
      // C1: a booking deleted here (waiting for «Geri al») is not put back by the server's echo of an earlier change of it
      await closeSheet(p); await L.goDay(p, "2026-12-22"); await p.waitForTimeout(300);
      await p.evaluate((id) => document.querySelector('#cal .ev[data-id="' + id + '"]').click(), G4.id);
      await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(300);
      const g4 = s.db.appts.find((a) => a.id === G4.id); g4.updated_at = new Date(Date.now() + 1000).toISOString();
      s.ctl.rt("UPDATE", "appts", { ...g4 }, { id: G4.id }); await p.waitForTimeout(800);
      check(!/Exo Silinen/.test(await evs()), "D11 a live echo does not bring back a booking deleted here: " + (await evs()));
      // C3: a live change logged while a full load was on its way is put on again after the load — but an older one does not
      // replace the newer copy the load brought
      const g2 = { on: true, hit: false, go: null };
      await s.context.route("**/rest/v1/appts?**", async (route, q) => {
        if (g2.on && q.method() === "GET" && /select=\*/.test(q.url()) && /date=gte/.test(q.url())) { g2.on = false; g2.hit = true; await new Promise((r) => (g2.go = r)); }
        return route.fallback();
      });
      s.ctl.rt("UPDATE", "staff", {}, {});
      for (let i = 0; i < 40 && !g2.hit; i++) await p.waitForTimeout(100);
      check(g2.hit, "(the second full load is held)");
      const g5 = s.db.appts.find((a) => a.id === G5.id);
      Object.assign(g5, { name: "Canli Kohne", updated_at: new Date(Date.now() + 1000).toISOString() });
      s.ctl.rt("UPDATE", "appts", { ...g5 }, { id: G5.id }); await p.waitForTimeout(300);
      Object.assign(g5, { name: "Canli Yeni", updated_at: new Date(Date.now() + 5000).toISOString() });   // changed again; the load brings this
      g2.go(); await p.waitForTimeout(1500);
      const ev5 = await evs();
      check(/Canli Yeni/.test(ev5) && !/Canli Kohne/.test(ev5), "D12 an older live change does not replace the newer copy of the load: " + ev5);
      // P9: back in the app after a while, the small lists are read whole: a specialist renamed meanwhile (no live message,
      // the same number of rows) shows with the new name
      await closeSheet(p);
      s.db.readers.find((r) => r.id === L.R2).name = "Ilkin Yeni";
      const hide = (h) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); }, h);
      await hide(true); await p.clock.fastForward(30000); await hide(false); await p.waitForTimeout(2500);
      const bt = await p.evaluate(() => document.body.innerText);
      check(/Ilkin Yeni/.test(bt), "D13 a specialist renamed while the app was away shows with the new name on return: " + bt.slice(0, 200));
      check(!s.errors.length, "D: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // 19.12 (owner): weeks are Saturday–Friday — this week starts on Saturday 12.12, the last one on 05.12
  // ---------- C. statistics (statData / ended / done / findEdit / refreshNow's «written earlier for an older day») ----------
  if (want("C")) {
    const db = L.seed();
    const AG3 = "33333333-3333-4333-8333-333333333333", GONE1 = L.uuid(), GONE2 = L.uuid();
    db.staff.push({ id: AG3, name: "Gizli Agent", role: "agent", want: null, created_at: iso(NOW - 30 * D), hide_stats: true });
    const w = (o) => row(Object.assign({ created_at: "2026-12-15T08:00:00Z", updated_at: "2026-12-15T08:00:00Z" }, o));
    db.appts = [
      w({ date: "2026-12-17", time: "08:00", duration: 120, name: "Bitdi Indi", phone: "050 600 00 01" }),               // ends 10:00 = now: Uğurlu
      w({ date: "2026-12-17", time: "09:00", duration: 90, name: "Davam Edir", phone: "050 600 00 02" }),                // until 10:30: not yet
      w({ date: "2026-12-12", time: "10:00", name: "Ilk Gun", phone: "050 600 00 03", created_at: "2026-12-12T05:00:00Z" }),   // written and held on the week's first day
      w({ date: "2026-12-12", time: "12:00", name: "Ilk Gun Legv", phone: "050 600 00 04", status: "cancel", created_at: "2026-12-01T08:00:00Z" }),
      w({ date: "2026-12-24", time: "12:00", name: "Son Gun Yazilan", phone: "050 600 00 05", created_at: "2026-12-17T05:00:00Z" }),   // written today (the week's last day) for next week
      w({ date: "2026-12-16", time: "12:00", name: "Kecmise Yazilan", phone: "050 600 00 06", created_at: "2026-12-17T05:30:00Z" }),   // written today for yesterday
      w({ date: "2026-12-16", time: "15:00", name: "Rezerv Saymir", phone: "050 600 00 07", status: "hold", hold_until: iso(NOW - D) }),
      w({ date: "2026-10-01", time: "12:00", name: "Kohne Gune", phone: "050 600 00 08" }),                              // written this week for a day before the loaded weeks
      w({ date: "2026-12-14", time: "12:00", name: "Mutexessis Yazdi", phone: "050 600 00 09", created_by: L.SPEC, created_at: "2026-12-17T05:00:00Z" }),
      w({ date: "2026-12-14", time: "13:00", name: "Gizli Yazdi", phone: "050 600 00 10", created_by: AG3 }),
      w({ date: "2026-12-14", time: "14:00", name: "Silinmis Bir", phone: "050 600 00 11", created_by: GONE1 }),
      w({ date: "2026-12-14", time: "15:00", name: "Silinmis Iki", phone: "050 600 00 12", created_by: GONE2 }),
    ];
    db.stat_edits = [
      { id: 1, kind: "sales", per: "week", period_start: "2026-12-12", agent_id: L.AGENT, col: "r", value: 7, updated_by: L.OWNER },
      { id: 2, kind: "sales", per: "week", period_start: "2026-12-12", agent_id: L.SPEC, col: "w", value: 3, updated_by: L.OWNER },
      { id: 3, kind: "sales", per: "month", period_start: "2026-12-01", agent_id: L.AGENT, col: "w", value: 9, updated_by: L.OWNER },
      { id: 4, kind: "sales", per: "week", period_start: "2026-12-12", agent_id: L.OWNER, col: "w", value: 2, updated_by: L.OWNER },
      { id: 5, kind: "sales", per: "week", period_start: "2026-12-05", agent_id: L.AGENT, col: "a", value: 50, updated_by: L.OWNER },   // a typed Yazdı for the whole last week
    ];
    const s = await L.open(L.OWNER, { db, clock: Z });
    try {
      const p = s.page; await ready(p);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400);
      const table = (cols) => p.evaluate((cs) => {
        const tb = [...document.querySelectorAll("#main table")].find((x) => cs.every((c) => [...x.querySelectorAll("thead th")].some((h) => h.textContent.trim() === c)));
        if (!tb) return null;
        const hr = [...tb.querySelectorAll("thead tr")], last = hr[hr.length - 1], lead = hr.length > 1 ? 1 : 0;
        const idx = cs.map((c) => [...last.querySelectorAll("th")].findIndex((h) => h.textContent.trim() === c) + lead);
        return [...tb.querySelectorAll("tbody tr, tfoot tr")].map((r) => [r.children[0].textContent.trim()].concat(idx.map((i) => r.children[i] ? r.children[i].textContent.trim() : null)));
      }, cols);
      await L.goSec(p, "cweek"); await p.waitForTimeout(600);
      const H = ["WP", "ümumi", "Yazdı", "Uğurlu", "Ləğv"];
      const t = await table(H);
      const get = (re) => (t || []).filter((r) => re.test(r[0]));
      const ag = get(/^Nurlana/)[0], tot = get(/Cəmi/)[0], adsiz = get(/Adsız/);
      // Nurlana wrote 6 this week (on its first and last day, one for a day before the loaded weeks; not the reserve, not the
      // one written 01.12); 3 ended (on the first day, yesterday, one ending right now; not the one still running), 1 cancelled
      check(ag && ag[3] === "6" && ag[4] === "3" && ag[5] === "1", "C1 Nurlana: Yazdı 6, Uğurlu 3, Ləğv 1 (reserve, a running session, boundaries): " + JSON.stringify(t));
      check(ag && ag[2] === "7", "C2 an older single «Müraciət» number shows as «ümumi»: " + JSON.stringify(ag));
      check(!get(/Gizli/).length, "C3 an agent kept out of the statistics has no row: " + JSON.stringify(t));
      check(adsiz.length === 1 && adsiz[0][3] === "2", "C4 every unknown author shares one «Adsız» row: " + JSON.stringify(adsiz));
      check(!t.some((r) => r[0] === "Əli" && r[1] !== "·"), "C5 a specialist has no numbers in the sales columns (not even with a typed number): " + JSON.stringify(t));
      const sum = (k) => t.filter((r) => !/Cəmi|Uğurlu seans/.test(r[0])).reduce((n, r) => n + (+r[k] || 0), 0);
      check(tot && +tot[3] === sum(3) && +tot[4] === sum(4) && +tot[1] === sum(1) && sum(1) === 2, "C6 the total row is the sum of the rows (Yazdı, Uğurlu, WP): " + JSON.stringify(t));
      // ST9: «Keçən dövr» of an unfinished week counts the same days only — a typed Yazdı of the WHOLE last week is not used there
      const cmp = await p.evaluate(() => { const d = document.querySelector("#main .pertot > div"); return d ? d.textContent.replace(/\s+/g, " ").trim() : null; });
      const hint = await p.evaluate(() => document.body.innerText.indexOf("eyni sayda gün") >= 0);
      check(cmp && !/50|↓/.test(cmp), "C10 the comparison with the same days of last week does not take the typed whole-week Yazdı (50): " + cmp);
      check(hint, "(this week is unfinished: the comparison is «eyni sayda gün»)");
      // the same three numbers per service («Xidmətlər üzrə»): Uğurlu R counts ended sessions, not the ones written
      const sv = await table(["Yazdı R", "Uğurlu R", "Ləğv R"]), agS = (sv || []).filter((r) => /^Nurlana/.test(r[0]))[0];
      check(agS && agS[1] === "6" && agS[2] === "3" && agS[3] === "1", "C9 per service: Nurlana Ruqya 6 / 3 / 1: " + JSON.stringify(sv));
      // the month's typed number belongs to the month only, not to the week that starts the same day
      await L.goSec(p, "week"); await p.waitForTimeout(600);
      const t2 = await table(H), ag2 = (t2 || []).filter((r) => /^Nurlana/.test(r[0]))[0];
      check(!ag2 || ag2[1] === "—", "C7 a typed month number is not shown in the week starting the same day: " + JSON.stringify(t2));
      check(!s.errors.length, "C: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---------- G. «Yeni pasiyent / Qayıdan» (newRet / patients' first visit) ----------
  if (want("G")) {
    const db = L.seed();
    const AG3 = "33333333-3333-4333-8333-333333333333";
    db.staff.push({ id: AG3, name: "Gizli Agent", role: "agent", want: null, created_at: iso(NOW - 30 * D), hide_stats: true });
    const v = (date, name, phone, o) => row(Object.assign({ date, time: "10:00", name, phone, created_at: iso(+new Date(date + "T00:00:00Z") - 2 * D) }, o));
    db.appts = [
      v("2026-12-12", "Ilk Gelis", "050 700 00 01"),                                   // first visit on the week's first day: new
      v("2026-12-14", "Iki Defe", "050 700 00 02"), v("2026-12-15", "Iki Defe", "050 700 00 02"),   // twice this week: one new patient
      v("2026-12-01", "Legvden Sonra", "050 700 00 03", { status: "cancel" }), v("2026-12-14", "Legvden Sonra", "050 700 00 03", { time: "12:00" }),   // a cancelled booking before is no visit: new
      v("2026-12-14", "Gizli Yazan", "050 700 00 04", { created_by: AG3, time: "14:00" }),   // written by an agent kept out of the statistics
      v("2026-11-20", "Qayidan", "050 700 00 05"), v("2026-12-15", "Qayidan", "050 700 00 05", { time: "12:00" }),   // came before: returning
      v("2026-09-01", "Cox Kohne", "050 700 00 06"), v("2026-12-16", "Cox Kohne", "050 700 00 06"),   // came before the loaded weeks (patients' history): returning
      v("2026-12-16", "Admin Yazdi", "050 700 00 07", { created_by: L.OWNER, time: "15:00" }),   // the admin's: not in an agent's numbers
    ];
    const s = await L.open(L.OWNER, { db, clock: Z });
    try {
      const p = s.page; await ready(p);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await L.goSec(p, "cweek"); await p.waitForTimeout(1200);
      const nr = await p.evaluate(() => [...document.querySelectorAll("#main .newret b")].map((b) => b.textContent.trim()));
      check(nr[0] === "4" && nr[1] === "2", "G1 this week: 4 new (first visit on the first day; two visits = one; a cancelled booking before is no visit; not the hidden agent's), 2 returning (one by the history before the loaded weeks): " + JSON.stringify(nr));
      check(!s.errors.length, "G: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
    // an agent sees the numbers of his own bookings only
    const s2 = await L.open(L.AGENT, { db: JSON.parse(JSON.stringify(db)), clock: Z });
    try {
      const p = s2.page; await ready(p);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await L.goSec(p, "cweek"); await p.waitForTimeout(1200);
      const nr = await p.evaluate(() => [...document.querySelectorAll("#main .newret b")].map((b) => b.textContent.trim()));
      check(nr[0] === "3" && nr[1] === "2", "G2 the agent: 3 new, 2 returning (not the admin's patient): " + JSON.stringify(nr));
    } finally { await s2.close(); }
  }
  // ---------- H. a phone whose clock is behind the server's: a reserve ends by the SERVER's time (holdLive + skew) ----------
  if (want("H")) {
    const db = L.seed();
    const HR = row({ date: "2026-12-22", time: "12:00", name: "Saat Geride", phone: "050 800 00 01", status: "hold", created_by: L.OWNER, hold_until: iso(NOW + 3600e3) });
    db.appts = [HR];
    const s = await L.open(L.OWNER, { db, clock: Z });
    try {
      const p = s.page; await ready(p);
      // the server's clock is 2 hours ahead of this phone's: the reserve (until phone-time + 1 h) is already over there
      await s.context.route("**/version.txt*", (r) => r.fulfill({ status: 200, headers: { date: new Date(NOW + 2 * 3600e3).toUTCString(), "content-type": "text/plain" }, body: "" }));
      s.ctl.clockShift = 2 * 3600e3;   // 19.12 (c3): the fake server's own clock (its overlap trigger) is 2 hours ahead too
      await p.reload(); await ready(p);
      const e = await newBk(s, { reader: L.R1, date: "2026-12-22", time: "12:00", dur: 60, name: "Vaxti Bitib", phone: "050 800 00 02" });
      check(!e && s.db.appts.some((a) => a.name === "Vaxti Bitib"), "H1 a reserve over by the server's clock does not hold the time on a phone running behind: " + e);
      check(!s.errors.length, "H: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---------- F. the offline copy ----------
  if (want("F")) cacheChecks();
  // ---------- P. one patient = number + name (pkey / digits) ----------
  if (want("P")) {
    const db = L.seed();
    const B2 = row({ date: "2026-12-23", name: "Deyisen Nomre", phone: "050 900 00 02" });
    db.appts = [
      row({ date: "2026-12-10", name: "Ayten Bir", phone: "+994 55 222 33 44" }), row({ date: "2026-12-12", name: "Ayten Bir", phone: "055 222 33 44" }),   // one number in two forms
      row({ date: "2026-12-10", name: "Eyni Ad", phone: "412 34 56" }), row({ date: "2026-12-12", name: "Eyni Ad", phone: "413 34 56" }),                // two 7-digit numbers: two patients
      row({ date: "2026-12-10", name: "Deyisen Nomre", phone: "050 900 00 01" }), B2,
    ];
    const s = await L.open(L.OWNER, { db, clock: Z });
    try {
      const p = s.page; await ready(p);
      const cards = async () => { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(800); return p.evaluate(() => [...document.querySelectorAll('#plist [data-act="patient"]')].map((x) => x.textContent.replace(/\s+/g, " "))); };
      const n = (l, re) => l.filter((x) => re.test(x)).length;
      let l = await cards();
      check(n(l, /Ayten Bir/) === 1, "P1 «+994 55 …» and «055 …» with one name are one patient: " + JSON.stringify(l));
      check(n(l, /Eyni Ad/) === 2, "P2 two different 7-digit numbers with one name are two patients: " + JSON.stringify(l));
      check(n(l, /Deyisen Nomre/) === 2, "(two numbers, two patients at first)");
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
      const e = await editBk(s, B2.id, { phone: "050 900 00 01" });
      check(!e, "(the number is corrected) " + e);
      l = await cards();
      check(n(l, /Deyisen Nomre/) === 1, "P3 a booking whose number was corrected joins the patient of that number: " + JSON.stringify(l));
      check(!s.errors.length, "P: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
