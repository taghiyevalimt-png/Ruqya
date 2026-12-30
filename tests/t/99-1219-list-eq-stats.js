// 19.12 (owner 18:26: «Сделай так чтобы данные статистики и данные из списков были равными»): Pasiyentlər → «Ləğv
// olunanlar» and Statistika must give THE SAME numbers. A randomized INDEPENDENT oracle (computed here from the raw rows by
// the owner's rules, not with the app's functions): random bookings over ~10 weeks — sales agents, two admins, two
// specialists writing their own bookings, an agent hidden in statistics, a deleted author and one with no author;
// «Ləğv» and «Gəlmədi» with ✅ / ✅✅ / ✅✅✅ (a «Ləğv» with ✅✅✅ = «Satış edildi» = not a cancellation; a «Gəlmədi» with
// ✅✅✅ stays one), reserves (never counted), converted reserves (booked_at), bookings that took place.
// Checked, for weeks 0…6 back (the oldest outside the loaded window → loaded on demand) and two statistics months:
//  - admin: «Cəmi N» (week chosen) == Statistika tile «Ləğv» == «Ümumi cədvəl» «Cəmi» «Ləğv» == oracle;
//    every row of «Ləğv olunanlar — agentlər üzrə» == that person's «Ləğv» in «Ümumi cədvəl» == oracle
//    (unknown / no author = «Adsız» in statistics); with the agent filter (each agent) «Cəmi» == the agent's «Ləğv»;
//    the separate block «Statistikaya düşməyən ləğvlər — N» == specialist-own + hidden people's;
//    «Hamısı»: the list holds exactly the oracle's cancellations, and bucketed by the statistics MONTH it equals the
//    month's «Ləğv» per person;
//  - a specialist: «Cəmi» (week) == his «Sizə kim neçə seans yazıb» «Ləğv» (his own bookings included there);
//  - a sales agent: his row in the agents' table == his own «Ləğv» tile in Statistika.
const { open, check, seed, OWNER, AGENT, SPEC, R1, R2 } = require("../lib");

const AG2 = "33333333-3333-4333-8333-333333333333", HID = "44444444-4444-4444-8444-444444444444";
const ADM2 = "66666666-6666-4666-8666-666666666666", SPEC2 = "77777777-7777-4777-8777-777777777777";
const GHOST = "55555555-5555-4555-8555-555555555555";   // deleted author (not in staff)
const CLOCK = "2026-12-24T08:00:00Z";                   // Thursday 12:00 Baku
const TODAY = "2026-12-24";
const MON = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const wd = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const satOf = (d) => addDays(d, -((wd(d) + 1) % 7));
const fmt = (d, y) => { const t = new Date(d + "T00:00:00Z"); return t.getUTCDate() + " " + MON[t.getUTCMonth()] + (y ? " " + t.getUTCFullYear() : ""); };
const firstDay = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); // 31.12.2026 (owner): a statistics month is the calendar month (until then from its first Friday)
const monthOf = (y, m) => { const ny = m === 11 ? y + 1 : y, nm = (m + 1) % 12; return { s: firstDay(y, m), e: addDays(firstDay(ny, nm), -1) }; };
const norm = (s) => String(s || "").replace(/[\u00a0\u202f\u2009]/g, " ").replace(/\s+/g, " ").trim();

const NAME = { [OWNER]: "Admin", [AGENT]: "Nurlana", [AG2]: "Nərmin", [ADM2]: "Rəşad", [SPEC]: "Əli", [SPEC2]: "İlkin", [HID]: "Gizli" };
const ROLE = { [OWNER]: "admin", [AGENT]: "agent", [AG2]: "agent", [ADM2]: "admin", [SPEC]: "specialist", [SPEC2]: "specialist", [HID]: "agent" };

function makeDb() {
  let x = 1912261826; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const db = seed(), now = "2026-10-20T10:00:00Z";
  db.appts = [];
  db.staff = [OWNER, AGENT, AG2, ADM2, SPEC, SPEC2, HID].map((id) => ({ id, name: NAME[id], role: ROLE[id], want: null, created_at: now, hide_stats: id === HID }));
  let n = 0; const slot = {};
  const BY = [AGENT, AGENT, AGENT, AG2, AG2, OWNER, ADM2, SPEC, SPEC2, HID, GHOST, null];
  for (let d = "2026-10-31"; d <= "2027-01-08"; d = addDays(d, 1)) {
    const k = 1 + Math.floor(rnd() * 4) + (wd(d) === 5 || wd(d) === 6 ? 1 : 0);
    for (let j = 0; j < k; j++) {
      const i = slot[d] = (slot[d] || 0) + 1, m = 8 * 60 + (i - 1) * 30;
      const r = rnd(), status = r < 0.45 ? "cancel" : r < 0.7 ? "noshow" : r < 0.88 ? pick(["wait", "paid"]) : "hold";
      const by = pick(BY), rid = by === SPEC ? R1 : by === SPEC2 ? R2 : pick([R1, R2]);
      const cr = new Date(Date.parse(d + "T09:00:00Z") - Math.floor(rnd() * 30) * 864e5 - Math.floor(rnd() * 86400) * 1000).toISOString();
      const conv = status !== "hold" && rnd() < 0.1;   // a converted reserve: Yazdı by booked_at; Ləğv as any other
      db.appts.push({ id: "eeeeeeee-0000-4000-8000-" + String(++n).padStart(12, "0"), reader_id: rid, date: d, time: String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"),
        duration: 30, name: "L" + String(n).padStart(3, "0"), phone: "050 5" + String(n).padStart(6, "0"), price: 0, share: 0, status, note: "", settled: false, service: pick(["Ruqya", "Hicama", "Masaj"]),
        confirmed: false, place: "ofis", follow: status === "cancel" || status === "noshow" ? Math.floor(rnd() * 4) : 0,
        hold_until: status === "hold" ? new Date(Date.parse(CLOCK) + 2 * 864e5).toISOString() : null, booked_at: conv ? cr : null,
        created_by: by, created_at: conv ? new Date(Date.parse(cr) - 3 * 864e5).toISOString() : cr, updated_at: cr });
    }
  }
  return db;
}

// ---------- the oracle (owner's rules) ----------
const isCx = (a) => (a.status === "cancel" && a.follow < 3) || a.status === "noshow";   // ✅✅✅ on «Ləğv» = «Satış edildi»
const outSt = (a) => ROLE[a.created_by] === "specialist" || a.created_by === HID;
const who = (a) => NAME[a.created_by] && a.created_by !== HID ? NAME[a.created_by] : "Adsız";
function oracle(db, r) {
  const rows = db.appts.filter((a) => isCx(a) && a.date >= r.s && a.date <= r.e);
  const st = rows.filter((a) => !outSt(a)), by = {};
  st.forEach((a) => { by[who(a)] = (by[who(a)] || 0) + 1; });
  return { n: st.length, by, aside: rows.length - st.length, ids: st.map((a) => a.id) };
}

// ---------- the screens ----------
async function waitQuiet(p, sel, re) {
  for (let i = 0; i < 80; i++) { const t = await p.textContent(sel).catch(() => ""); if (!re.test(t)) return; await p.waitForTimeout(100); }
}
async function listShot(p) {
  await waitQuiet(p, "#plist", /yüklənir|yükləmək olmadı/);
  return p.evaluate(() => {
    const pl = document.getElementById("plist"), t = (e) => (e ? e.textContent : "").replace(/[\u00a0\u202f\u2009]/g, " ").replace(/\s+/g, " ").trim();
    const m = /Cəmi (\d+) ləğv olunan qəbul/.exec(t(pl)), ah = pl.querySelector("h3.cxaside"), am = ah && /(\d+)\s*$/.exec(t(ah));
    const rows = {}; [].forEach.call(pl.querySelectorAll(".cstat tbody tr"), (tr) => { if (tr.cells.length < 2) return; const c = [].map.call(tr.cells, t); rows[c[0]] = c.slice(1).reduce((s, v) => s + (+v || 0), 0); });
    const lab = pl.querySelector(".pcweek .label");
    return { cemi: m ? +m[1] : (/Filtrə uyğun|yoxdur/.test(t(pl)) ? 0 : -1), rows, aside: am ? +am[1] : 0, label: lab ? t(lab) : "", text: t(pl) };
  });
}
async function statShot(p) {
  await waitQuiet(p, "#main", /yüklənir/);
  return p.evaluate(() => {
    const t = (e) => (e ? e.textContent : "").replace(/[\u00a0\u202f\u2009]/g, " ").replace(/\s+/g, " ").trim();
    const big = document.querySelector('#main [data-st^="big-"]'), out = { head: t(document.querySelector("#main .sthead .label")), rows: {}, tot: null, tile: null };
    const tiles = document.querySelectorAll("#main .pertot > div");
    if (tiles.length === 3) out.tile = +t(tiles[2].querySelector("b"));
    if (big) {
      const hd = [].map.call(big.querySelectorAll("thead tr.sub th"), t), i = hd.indexOf("Ləğv") + 1;
      [].forEach.call(big.querySelectorAll("tbody tr"), (tr) => { const c = [].map.call(tr.cells, t); if (c.length > i) out.rows[c[0]] = c[i]; });
      const f = big.querySelector("tfoot tr"); if (f) out.tot = +t(f.cells[i]);
    }
    const sp = document.querySelector('#main [data-st^="spag-"] tfoot tr');
    if (sp) out.spec = +t(sp.cells[3]);
    return out;
  });
}
async function setAgent(p, id) {
  await p.click('#main [data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips");
  if (await p.locator('#sheet [data-act="pf-clear"]').count()) { await p.click('#sheet [data-act="pf-clear"]'); await p.waitForTimeout(100); }
  if (id) await p.click('#sheet [data-act="pf-tog"][data-g="a"][data-id="' + id + '"]');
  await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
}
async function openApp(user, db) {
  const s = await open(user, { db, clock: CLOCK });
  await s.page.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await s.page.waitForTimeout(1500);
  return s;
}
const goCancel = async (p) => { await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(500); };
const weekAt = (off) => { const s = addDays(satOf(TODAY), -7 * off); return { s, e: addDays(s, 6) }; };
// the list: «Hamısı» → › (this week) → ‹ × off
async function listWeek(p, off) {
  await p.click('#plist [data-act="pc-wall"]'); await p.waitForTimeout(120); await p.click('#plist [data-act="pc-week"][data-n="1"]'); await p.waitForTimeout(120);
  for (let i = 0; i < off; i++) { await p.click('#plist [data-act="pc-week"][data-n="-1"]'); await p.waitForTimeout(120); }
  return listShot(p);
}
async function statWeek(p, off) {
  await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(250);
  for (let i = 0; i < off; i++) { await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await p.waitForTimeout(250); }
  return statShot(p);
}
const sameRows = (a, b) => { const k = new Set(Object.keys(a).concat(Object.keys(b))); for (const x of k) if ((+a[x] || 0) !== (+b[x] || 0)) return false; return true; };
const listRows = (rows) => { const o = {}; for (const k of Object.keys(rows)) { if (k === "Cəmi") continue; const n = k === "Adsız istifadəçi" || k === "—" ? "Adsız" : k; o[n] = (o[n] || 0) + rows[k]; } return o; };

module.exports = async () => {
  const db = makeDb();
  const WEEKS = [0, 1, 2, 3, 4, 5, 6];
  check(weekAt(6).s < addDays(TODAY, -45), "the oldest checked week lies outside the loaded window: " + weekAt(6).s);
  // ---------------- admin ----------------
  {
    const s = await openApp(OWNER, db), p = s.page;
    try {
      const L = {}, LA = {}, LN = {}, S = {};
      await goCancel(p);
      for (const off of WEEKS) L[off] = await listWeek(p, off);
      await setAgent(p, AGENT); for (const off of WEEKS) LA[off] = await listWeek(p, off);
      await setAgent(p, AG2); for (const off of WEEKS) LN[off] = await listWeek(p, off);
      await setAgent(p, null);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500);
      for (const off of WEEKS) S[off] = await statWeek(p, off);
      for (const off of WEEKS) {
        const wk = weekAt(off), ex = oracle(db, wk), tag = "week " + off + " (" + wk.s + "…" + wk.e + ")";
        const l = L[off], st = S[off];
        check(st.head.indexOf(fmt(wk.s)) >= 0 && st.head.indexOf(fmt(wk.e, true)) >= 0, tag + ": statistics shows that week: " + st.head);
        check(l.cemi === ex.n, tag + ": list «Cəmi» " + l.cemi + " = oracle " + ex.n);
        check(st.tile === ex.n && st.tot === ex.n, tag + ": Statistika «Ləğv» tile " + st.tile + " / «Ümumi cədvəl» Cəmi " + st.tot + " = oracle " + ex.n);
        check(l.cemi === st.tile, tag + ": LIST «Cəmi» = STATISTICS «Ləğv»: " + l.cemi + " vs " + st.tile);
        const lr = listRows(l.rows), sr = {}; for (const k of Object.keys(st.rows)) if (st.rows[k] !== "·") sr[k] = +st.rows[k];
        check(sameRows(lr, ex.by), tag + ": agents' table rows = oracle: " + JSON.stringify(lr) + " vs " + JSON.stringify(ex.by));
        check(sameRows(sr, ex.by), tag + ": «Ümumi cədvəl» «Ləğv» per person = oracle: " + JSON.stringify(sr) + " vs " + JSON.stringify(ex.by));
        check(!("Gizli" in sr) && !("Gizli" in lr), tag + ": the hidden agent is in neither table");
        check(st.rows["Əli"] === "·" || !("Əli" in st.rows), tag + ": a specialist has «·» in «Ümumi cədvəl»: " + st.rows["Əli"]);
        check(l.aside === ex.aside, tag + ": separate block «Statistikaya düşməyən ləğvlər» " + l.aside + " = specialist-own + hidden " + ex.aside);
        check(LA[off].cemi === (ex.by.Nurlana || 0) && LA[off].cemi === (+st.rows.Nurlana || 0), tag + ": filter Nurlana: «Cəmi» " + LA[off].cemi + " = her «Ləğv» " + st.rows.Nurlana + " = oracle " + (ex.by.Nurlana || 0));
        check(LN[off].cemi === (ex.by["Nərmin"] || 0) && LN[off].cemi === (+st.rows["Nərmin"] || 0), tag + ": filter Nərmin: «Cəmi» " + LN[off].cemi + " = her «Ləğv» " + st.rows["Nərmin"] + " = oracle " + (ex.by["Nərmin"] || 0));
      }
      // months: Bu ay and the month before, against «Hamısı» bucketed by the month
      const months = [monthOf(2026, 11), monthOf(2026, 10)];
      const SM = [];
      await p.click('#top [data-act="st-sec"][data-id="cmonth"]'); await p.waitForTimeout(300); SM.push(await statShot(p));
      await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await p.waitForTimeout(300); SM.push(await statShot(p));
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(300);
      await p.click('#plist [data-act="pc-wall"]'); await p.waitForTimeout(300); await listShot(p);
      for (let i = 0; i < 10 && await p.locator('#plist [data-act="cx-more"]').count(); i++) { await p.click('#plist [data-act="cx-more"]'); await p.waitForTimeout(250); }
      const ids = await p.evaluate(() => { const out = [], pl = document.getElementById("plist"), h = pl.querySelector("h3.cxaside");
        [].forEach.call(pl.querySelectorAll('.card [data-act="view-appt"]'), (b) => { if (!h || (b.compareDocumentPosition(h) & 4)) out.push(b.getAttribute("data-id")); }); return out; });
      const all = oracle(db, { s: "2000-01-01", e: "2100-01-01" });
      check(ids.length === all.n && new Set(ids).size === ids.length && all.ids.every((x) => ids.includes(x)), "«Hamısı»: the list holds exactly the cancellations the statistics count: " + ids.length + " vs " + all.n +
        " missing " + all.ids.filter((x) => !ids.includes(x)).slice(0, 5).join(",") + " extra " + ids.filter((x) => !all.ids.includes(x)).slice(0, 5).join(","));
      const byId = {}; db.appts.forEach((a) => { byId[a.id] = a; });
      months.forEach((m, i) => {
        const st = SM[i], ex = oracle(db, m), tag = "month " + m.s + "…" + m.e;
        check(st.head.indexOf(fmt(m.s)) >= 0 && st.head.indexOf(fmt(m.e, true)) >= 0, tag + ": statistics shows that month: " + st.head);
        const fromList = {}; let n = 0;
        ids.forEach((id) => { const a = byId[id]; if (a.date >= m.s && a.date <= m.e) { n++; fromList[who(a)] = (fromList[who(a)] || 0) + 1; } });
        const sr = {}; for (const k of Object.keys(st.rows)) if (st.rows[k] !== "·") sr[k] = +st.rows[k];
        check(st.tile === ex.n && st.tot === ex.n && n === ex.n, tag + ": tile " + st.tile + " / Cəmi " + st.tot + " / list in the month " + n + " = oracle " + ex.n);
        check(sameRows(sr, ex.by) && sameRows(fromList, ex.by), tag + ": per person: stats " + JSON.stringify(sr) + " list " + JSON.stringify(fromList) + " oracle " + JSON.stringify(ex.by));
      });
      check(!s.errors.length, "admin: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---------------- a specialist (Əli = R1) ----------------
  {
    const s = await openApp(SPEC, db), p = s.page;
    try {
      const L = {}, S = {};
      await goCancel(p);
      for (const off of [0, 1, 2, 3]) L[off] = await listWeek(p, off);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500);
      for (const off of [0, 1, 2, 3]) S[off] = await statWeek(p, off);
      for (const off of [0, 1, 2, 3]) {
        const wk = weekAt(off), rows = db.appts.filter((a) => isCx(a) && a.reader_id === R1 && a.date >= wk.s && a.date <= wk.e);
        const ex = rows.filter((a) => a.created_by !== HID).length, hid = rows.length - ex, tag = "specialist week " + off + " (" + wk.s + ")";
        check(S[off].spec === ex, tag + ": «Sizə kim neçə seans yazıb» «Ləğv» " + S[off].spec + " = oracle " + ex);
        check(L[off].cemi === ex, tag + ": list «Cəmi» " + L[off].cemi + " = his statistics «Ləğv» " + ex + " (his own bookings included)");
        check(L[off].aside === hid, tag + ": separate block = hidden people's only: " + L[off].aside + " vs " + hid);
      }
      check(!s.errors.length, "specialist: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---------------- a sales agent (Nurlana) ----------------
  {
    const s = await openApp(AGENT, db), p = s.page;
    try {
      const L = {}, S = {};
      await goCancel(p);
      for (const off of [0, 1, 2]) L[off] = await listWeek(p, off);
      const why = norm(await p.textContent("#plist .cxwhy"));
      check(/yalnız öz rəqəminizi/.test(why), "agent: the note says the statistics show only his own number: " + why);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500);
      for (const off of [0, 1, 2]) S[off] = await statWeek(p, off);
      for (const off of [0, 1, 2]) {
        const ex = oracle(db, weekAt(off)).by.Nurlana || 0, tag = "agent week " + off;
        check(S[off].tile === ex && (L[off].rows.Nurlana || 0) === ex, tag + ": her «Ləğv» tile " + S[off].tile + " = her row in the list's table " + (L[off].rows.Nurlana || 0) + " = oracle " + ex);
      }
      check(!s.errors.length, "agent: no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
