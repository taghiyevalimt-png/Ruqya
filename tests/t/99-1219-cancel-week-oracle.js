// 19.12 (owner, round 9 F1): Pasiyentlər → «Ləğv olunanlar» gets a WEEK filter next to the existing filter
// (specialists / agents / levels). An independent oracle: random cancelled («Ləğv», status cancel — follow 0–3, 3 =
// «Satış edildi») and «Gəlmədi» (noshow) bookings over ~20 weeks, several agents (one admin, one unknown author) and
// specialists, extra ones on every Friday and Saturday (the week's edges), distractors (wait / paid / hold — never in
// the list). For pinned clocks (Saturday 00:30 Baku, Friday 23:30, mid-week, a later date whose older weeks are not
// in the loaded window) and for «Hamısı» + week offsets 0..5, combined with the filter, the test computes what the
// section must show: which bookings (by SESSION date in the Saturday–Friday week), «Cəmi N», the table «Ləğv olunanlar
// — agentlər üzrə» (✅ / ✅✅ / ✅✅✅ / Etməyib per agent, admins apart, «Cəmi» row) and its Kopyala text — and compares
// with the screen. Also: ‹ › limits, labels, «Hamısı» = the old behaviour (the oracle for «Hamısı» is the old code's
// rules: the first phase passes on the code before the feature), loading note for a week older than the loaded
// window, session-only state, ru labels, 320 px, no page errors.
const { open, check, seed, OWNER, AGENT, R1, R2 } = require("../lib");

const AG2 = "33333333-3333-4333-8333-333333333333", AG3 = "44444444-4444-4444-8444-444444444444";
const GHOST = "55555555-5555-4555-8555-555555555555";   // an author no longer in staff → «Adsız istifadəçi»
const R3 = "aaaaaaaa-0000-4000-8000-000000000003";
const ST_WEEK0 = "2026-10-31";
const MON = { az: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"] };
const TXT = { az: { cur: "Bu həftə", last: "Keçən həftə", all: "Hamısı", none: "Adsız istifadəçi", adm: "Adminlər", tot: "Cəmi", etm: "etməyib", head: "Ləğv olunanlar — agentlər üzrə", cemi: (n) => "Cəmi " + n + " ləğv olunan qəbul", load: /yüklənir|yükləmək olmadı/ },
  ru: { cur: "Эта неделя", last: "Прошлая неделя", all: "Все", none: "Пользователь без имени", adm: "Админы", tot: "Итого", etm: "нет отметки", head: "Отменённые — по агентам", cemi: (n) => "Всего отменённых записей: " + n, load: /Загружа|загрузить/ } };

const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const wd = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const satOf = (d) => addDays(d, -((wd(d) - 6 + 7) % 7));
const bakuDay = (iso) => new Date(Date.parse(iso) + 4 * 3600e3).toISOString().slice(0, 10);
const fmt = (d, lang, y) => { const t = new Date(d + "T00:00:00Z"); return t.getUTCDate() + " " + MON[lang][t.getUTCMonth()] + (y ? " " + t.getUTCFullYear() : ""); };
const norm = (s) => String(s || "").replace(/[\u00a0\u202f\u2009]/g, " ").replace(/\s+/g, " ").trim();

// ---------- the data ----------
function makeDb() {
  let x = 20261219; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const db = seed(), now = "2026-12-01T10:00:00Z";
  db.appts = [];
  db.readers.push({ id: R3, name: "Rüxsarə", archived: false, created_at: "2026-11-03T00:00:00Z", color: "#5aa36b", price: 0, share: 0 });
  db.staff.push({ id: AG2, name: "Nərmin", role: "agent", want: null, created_at: now, hide_stats: false },
    { id: AG3, name: "Kamran", role: "agent", want: null, created_at: now, hide_stats: false });
  let n = 0;
  const slot = {};
  const add = (date, status, follow, by, rid, extra) => {
    const i = slot[date] = (slot[date] || 0) + 1; if (i > 30) return;
    const m = 8 * 60 + (i - 1) * 30, time = String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
    const name = "Q" + String(++n).padStart(3, "0");
    db.appts.push(Object.assign({ id: "dddddddd-0000-4000-8000-" + String(n).padStart(12, "0"), reader_id: rid, date, time, duration: 60, name, phone: "050 3" + String(n).padStart(6, "0"),
      price: 0, share: 0, status, note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow, hold_until: null, booked_at: null,
      created_by: by, created_at: now, updated_at: now }, extra || {}));
  };
  const BY = [AGENT, AGENT, AG2, AG2, AG3, OWNER, GHOST], RS = [R1, R2, R3];
  for (let d = "2026-10-17"; d <= "2027-03-06"; d = addDays(d, 1)) {
    const k = Math.floor(rnd() * 3) + ((wd(d) === 5 || wd(d) === 6) ? 2 : 0);   // Fridays and Saturdays get more
    for (let j = 0; j < k; j++) add(d, rnd() < 0.65 ? "cancel" : "noshow", Math.floor(rnd() * 4), pick(BY), pick(RS));
    if (rnd() < 0.5) add(d, pick(["wait", "paid"]), Math.floor(rnd() * 3), pick(BY), pick(RS));   // came / will come: never in the list
    if (rnd() < 0.15) add(d, "hold", 0, pick(BY), pick(RS), { hold_until: "2026-12-" + String(10 + Math.floor(rnd() * 20)).padStart(2, "0") + "T10:00:00Z" });
  }
  return db;
}

// ---------- the oracle ----------
function expect(db, wk, f) {
  const staff = {}, role = {}; db.staff.forEach((s) => { staff[s.id] = s.name; role[s.id] = s.role; });
  // 19.12 (owner 18:26): «Satış edildi» (status cancel + ✅✅✅) is not a cancellation — not in the list; specialist-own /
  // hidden authors would go to the separate block (none here: authors are agents, an admin, an unknown author)
  const rows = db.appts.filter((a) => (a.status === "cancel" && a.follow < 3 || a.status === "noshow")
    && (!wk || (a.date >= wk.s && a.date <= wk.e))
    && (!f.r.length || f.r.includes(a.reader_id)) && (!f.a.length || f.a.includes(a.created_by)) && (!f.l.length || f.l.includes(a.follow)));
  const list = rows.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).map((a) => a.name);
  const g = {}; rows.forEach((a) => { const o = g[a.created_by] = g[a.created_by] || [0, 0, 0, 0]; o[a.follow]++; });
  // the ✅✅✅ column only when a shown «Gəlmədi» has ✅✅✅
  const c3 = rows.some((a) => a.follow === 3), cut = (v) => c3 ? v : v.slice(0, 3).concat(v.slice(4));
  const tab = Object.keys(g).map((k) => ({ k, adm: k === OWNER || role[k] === "admin", cells: cut([staff[k] || null, g[k][1], g[k][2], g[k][3], g[k][0]]), tot: g[k][0] + g[k][1] + g[k][2] + g[k][3] }));
  const cnt = (n) => rows.filter((a) => a.follow === n).length;
  return { n: rows.length, list, tab, c3, total: cut([null, cnt(1), cnt(2), cnt(3), cnt(0)]).slice(1) };
}

// ---------- the screen ----------
async function shot(p) {
  return p.evaluate(() => {
    const pl = document.getElementById("plist"), t = (e) => (e ? e.textContent : "").replace(/[\u00a0\u202f\u2009]/g, " ").replace(/\s+/g, " ").trim();
    const names = [].map.call(pl.querySelectorAll(".card"), (c) => { const m = /Q\d{3}/.exec(c.textContent); return m ? m[0] : "?"; });
    const rows = [].map.call(pl.querySelectorAll(".cstat tbody tr"), (tr) => [].map.call(tr.cells, (c) => t(c)));
    const bar = document.querySelector("#main .pcweek");
    const lab = bar && bar.querySelector(".label"), prev = bar && bar.querySelector('[data-act="pc-week"][data-n="-1"]'), next = bar && bar.querySelector('[data-act="pc-week"][data-n="1"]'), all = bar && bar.querySelector('[data-act="pc-wall"]');
    const more = pl.querySelector('[data-act="cx-more"]');
    return { text: t(pl), names, rows, more: more ? t(more) : "", bar: !!bar, label: lab ? t(lab) : null, prevOff: prev ? prev.disabled : null, nextOff: next ? next.disabled : null,
      allOn: all ? all.getAttribute("aria-pressed") : null, allText: all ? t(all) : null, barText: bar ? t(bar) : "" };
  });
}
function compare(sc, ex, lang, tag) {
  const T = TXT[lang];
  if (!ex.n) {
    check(!sc.names.length && !sc.rows.length && !new RegExp(T.cemi("[1-9]")).test(sc.text), tag + ": an empty week shows no cards / table / count: " + sc.text.slice(0, 200));
    return;
  }
  check(sc.text.indexOf(T.cemi(ex.n)) >= 0, tag + ": «" + T.cemi(ex.n) + "» expected, screen: " + ((sc.text.match(/(Cəmi \d+ ləğv[^.]*|Всего отменённых записей: \d+)/) || ["(none)"])[0]));
  const want = ex.list.slice(0, 60);
  check(JSON.stringify(sc.names) === JSON.stringify(want), tag + ": the cards (newest first, first 60): expected " + want.length + " " + want.slice(0, 8).join(",") + "… got " + sc.names.length + " " + sc.names.slice(0, 8).join(",") +
    "… missing " + want.filter((x) => !sc.names.includes(x)).slice(0, 10).join(",") + " extra " + sc.names.filter((x) => !want.includes(x)).slice(0, 10).join(","));
  if (ex.n > 60) check(/\(\d+\)/.test(sc.more) && sc.more.indexOf("(" + (ex.n - 60) + ")") >= 0, tag + ": «Daha çox göstər (" + (ex.n - 60) + ")»: " + sc.more);
  else check(!sc.more, tag + ": no «Daha çox göstər» for " + ex.n);
  // the table: agent rows (any order of equal totals; totals not increasing), then «Adminlər» + admin rows, then «Cəmi»
  const nm = (c) => c[0] === null ? TXT[lang].none : c[0], line = (c) => [nm(c)].concat(c.slice(1).map(String)).join("|");
  const ag = ex.tab.filter((x) => !x.adm), ad = ex.tab.filter((x) => x.adm), sr = sc.rows;
  let i = 0;
  const gotAg = sr.slice(0, ag.length).map((r) => r.join("|")), wantAg = ag.map((x) => line(x.cells));
  check(JSON.stringify(gotAg.slice().sort()) === JSON.stringify(wantAg.slice().sort()), tag + ": agent rows: expected " + JSON.stringify(wantAg) + " got " + JSON.stringify(sr));
  const tots = sr.slice(0, ag.length).map((r) => r.slice(1).reduce((s, v) => s + (+v || 0), 0));
  check(tots.every((v, j) => !j || v <= tots[j - 1]), tag + ": agents by count, most first: " + JSON.stringify(tots));
  i = ag.length;
  if (ad.length) {
    check(sr[i] && sr[i].length === 1 && sr[i][0] === TXT[lang].adm, tag + ": «" + TXT[lang].adm + "» row: " + JSON.stringify(sr[i]));
    const gotAd = sr.slice(i + 1, i + 1 + ad.length).map((r) => r.join("|")).sort(), wantAd = ad.map((x) => line(x.cells)).sort();
    check(JSON.stringify(gotAd) === JSON.stringify(wantAd), tag + ": admin rows: expected " + JSON.stringify(wantAd) + " got " + JSON.stringify(gotAd));
    i += 1 + ad.length;
  }
  if (ex.tab.length > 1) check(sr[i] && sr[i].join("|") === [TXT[lang].tot].concat(ex.total.map(String)).join("|"), tag + ": «Cəmi» row: expected " + ex.total.join(",") + " got " + JSON.stringify(sr[i]));
  check(sr.length === i + (ex.tab.length > 1 ? 1 : 0), tag + ": table rows count " + sr.length + " vs " + (i + (ex.tab.length > 1 ? 1 : 0)));
}

const F0 = { r: [], a: [], l: [] };
async function setFilter(p, f) {
  await p.click('#main [data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips"); await p.waitForTimeout(600);   /* 02.01.2027: sooner at the same place is the second touch of a double tap */
  if (await p.locator('#sheet [data-act="pf-clear"]').count()) { await p.click('#sheet [data-act="pf-clear"]'); await p.waitForTimeout(120); }
  for (const g of ["r", "a", "l"]) for (const id of f[g]) { await p.click('#sheet [data-act="pf-tog"][data-g="' + g + '"][data-id="' + id + '"]'); await p.waitForTimeout(60); }
  await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(350);
}
async function settle(p, lang, wantLabel) {
  for (let i = 0; i < 60; i++) {
    const sc = await shot(p);
    const labOk = wantLabel == null || (sc.label && sc.label.indexOf(wantLabel) >= 0);
    if (labOk && !TXT[lang].load.test(sc.text)) return sc;
    await p.waitForTimeout(100);
  }
  return shot(p);
}
// 19.12 (polish): inside one month the label is short — «19–25 dekabr 2026»; across months — «28 noyabr – 4 dekabr 2026»
const labelOf = (wk, off, lang) => wk.s.slice(0, 7) === wk.e.slice(0, 7) ? (+wk.s.slice(8)) + "–" + fmt(wk.e, lang, true) : fmt(wk.s, lang) + " – " + fmt(wk.e, lang, true);
function weekAt(today, off) { const s = addDays(satOf(today), -7 * off); return s < ST_WEEK0 ? null : { s, e: addDays(s, 6) }; }

async function openCancel(clock, db, lang, viewport) {
  const s = await open(OWNER, { db, clock, lang, viewport });
  const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
  await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(600);
  return s;
}

// one clock: phase 1 «Hamısı» for every filter (the old behaviour), phase 2 the weeks
async function runClock(db, clock, filters, lang, opt) {
  opt = opt || {};
  const today = bakuDay(clock), T = TXT[lang], tagc = clock + " " + lang;
  const s = await openCancel(clock, db, lang, opt.viewport);
  const p = s.page;
  try {
    await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    // phase 1
    for (const f of filters) {
      if (JSON.stringify(f) !== JSON.stringify(F0)) await setFilter(p, f);
      const sc = await settle(p, lang, null);
      compare(sc, expect(db, null, f), lang, tagc + " Hamısı " + JSON.stringify(f));
      if (JSON.stringify(f) !== JSON.stringify(F0)) await setFilter(p, F0);
    }
    check(!s.errors.length, tagc + ": no page errors (phase 1): " + s.errors.join(" | "));
    // phase 2
    let sc = await settle(p, lang, null);
    check(sc.bar, tagc + ": the week bar .pcweek is on the screen (F1)");
    check(sc.allOn === "true" && sc.allText.indexOf(T.all) >= 0, tagc + ": «" + T.all + "» pressed by default: " + sc.allOn + " " + sc.allText);
    check(sc.prevOff === false && sc.nextOff === false, tagc + ": from «Hamısı» both ‹ and › can be tapped: " + sc.prevOff + "/" + sc.nextOff);
    // the bar is under the filter line and above the table
    const order = await p.evaluate(() => { const b = document.querySelector("#main .pcweek"), f = document.querySelector("#main .pfbar"), c = document.querySelector("#plist .cstat");
      return { fb: !f || !!(f.compareDocumentPosition(b) & 4), bc: !c || !!(b.compareDocumentPosition(c) & 4) }; });
    check(order.fb && order.bc, tagc + ": .pcweek between the filter line and the table: " + JSON.stringify(order));
    if (lang === "ru") check(!/[əğşıƏĞŞ]/.test(sc.barText), tagc + ": no Azerbaijani text in the ru bar: " + sc.barText);
    for (const f of filters) {
      if (JSON.stringify(f) !== JSON.stringify(F0)) await setFilter(p, f);
      // «Hamısı» → › = this week
      await p.click('#main [data-act="pc-wall"]'); await p.waitForTimeout(150);
      await p.click('#main [data-act="pc-week"][data-n="1"]');
      let off = 0, wk = weekAt(today, 0);
      for (;;) {
        sc = await settle(p, lang, labelOf(wk, off, lang));
        const tag = tagc + " week " + off + " (" + wk.s + "…" + wk.e + ") " + JSON.stringify(f);
        check(sc.label && sc.label.indexOf(labelOf(wk, off, lang)) >= 0, tag + ": label has «" + labelOf(wk, off, lang) + "»: " + sc.label);
        check(off === 0 ? sc.label.indexOf(T.cur) >= 0 : off === 1 ? sc.label.indexOf(T.last) >= 0 : sc.label.indexOf(T.cur) < 0 && sc.label.indexOf(T.last) < 0, tag + ": label words: " + sc.label);
        check(sc.allOn === "false", tag + ": «" + T.all + "» not pressed when a week is chosen");
        check(sc.nextOff === (off === 0), tag + ": › disabled only at this week: " + sc.nextOff);
        const older = weekAt(today, off + 1);
        check(sc.prevOff === !older, tag + ": ‹ disabled only at the oldest week (" + ST_WEEK0 + "): " + sc.prevOff);
        compare(sc, expect(db, wk, f), lang, tag);
        if (opt.copy && off === 1 && JSON.stringify(f) === JSON.stringify(F0)) await checkCopy(p, db, wk, f, lang, tag, opt);
        if (!older || off >= (opt.maxOff || 5)) break;
        await p.click('#main [data-act="pc-week"][data-n="-1"]'); off++; wk = older;
      }
      if (opt.toOldest) {   // ‹ until the oldest week, then it stops
        let k = 0; while (weekAt(today, off + 1) && k < 30) { await p.click('#main [data-act="pc-week"][data-n="-1"]'); off++; k++; }
        wk = weekAt(today, off);
        sc = await settle(p, lang, labelOf(wk, off, lang));
        check(wk.s === ST_WEEK0 && sc.prevOff === true, tagc + ": the oldest week is " + ST_WEEK0 + " and ‹ stops there: " + sc.label + " prev disabled " + sc.prevOff);
        compare(sc, expect(db, wk, f), lang, tagc + " oldest week " + JSON.stringify(f));
        // › back to a newer week
        await p.click('#main [data-act="pc-week"][data-n="1"]'); off--; wk = weekAt(today, off);
        sc = await settle(p, lang, labelOf(wk, off, lang));
        compare(sc, expect(db, wk, f), lang, tagc + " › from the oldest " + JSON.stringify(f));
      }
      // back to «Hamısı»: exactly the old list again
      await p.click('#main [data-act="pc-wall"]');
      sc = await settle(p, lang, null);
      check(sc.allOn === "true", tagc + ": «" + T.all + "» pressed again");
      compare(sc, expect(db, null, f), lang, tagc + " Hamısı again " + JSON.stringify(f));
      if (opt.copy && JSON.stringify(f) === JSON.stringify(F0)) await checkCopy(p, db, null, f, lang, tagc + " Hamısı", opt);
      if (JSON.stringify(f) !== JSON.stringify(F0)) await setFilter(p, F0);
    }
    if (opt.session) {
      // ‹ from «Hamısı» = last week; the week stays while switching tabs; a restart is «Hamısı» again
      await p.click('#main [data-act="pc-week"][data-n="-1"]');
      const w1 = weekAt(today, 1);
      sc = await settle(p, lang, labelOf(w1, 1, lang));
      check(sc.label && sc.label.indexOf(T.last) >= 0, tagc + ": ‹ from «Hamısı» goes to last week: " + sc.label);
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(400); await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
      sc = await settle(p, lang, labelOf(w1, 1, lang));
      check(sc.label && sc.label.indexOf(labelOf(w1, 1, lang)) >= 0 && sc.allOn === "false", tagc + ": the week stays after switching tabs: " + sc.label);
      compare(sc, expect(db, w1, F0), lang, tagc + " after tabs");
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      if (!(await p.locator("#plist").count())) { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(300); }
      if (!(await p.locator('[data-act="p-sec"][data-id="cancel"][aria-pressed="true"]').count())) await p.click('[data-act="p-sec"][data-id="cancel"]');
      sc = await settle(p, lang, null);
      check(sc.allOn === "true", tagc + ": after a restart the week filter is «Hamısı» again (session only): " + sc.allOn + " " + sc.label);
      compare(sc, expect(db, null, F0), lang, tagc + " after restart");
    }
    if (opt.viewport) {
      const ov = await p.evaluate(() => { const b = document.querySelector("#main .pcweek"), m = document.getElementById("main"), r = b.getBoundingClientRect();
        return { bw: b.scrollWidth, bc: b.clientWidth, mw: m.scrollWidth, mc: m.clientWidth, right: r.right, vw: innerWidth }; });
      check(ov.bw <= ov.bc + 1 && ov.mw <= ov.mc + 1 && ov.right <= ov.vw + 1, tagc + ": 320 px fits: " + JSON.stringify(ov));
    }
    check(!s.errors.length, tagc + ": no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
}

// «Kopyala» of the table: «Nurlana - ✅ 1, ✅✅ 0, ✅✅✅ 1, etməyib 2» per row, the numbers of the chosen week
async function checkCopy(p, db, wk, f, lang, tag, opt) {
  await p.evaluate(() => navigator.clipboard.writeText(""));
  await p.click('#plist .cstat [data-act="st-copy-t"]'); await p.waitForTimeout(250);
  const txt = norm((await p.evaluate(() => navigator.clipboard.readText())).replace(/\n/g, "¶")).replace(/¶/g, "\n");
  const ex = expect(db, wk, f), ck = "\u2705";
  for (const x of ex.tab) {
    const c = x.cells, nm = c[0] === null ? TXT[lang].none : c[0];
    const ln = nm + " - " + ck + " " + c[1] + ", " + ck + ck + " " + c[2] + ", " + (ex.c3 ? ck + ck + ck + " " + c[3] + ", " + TXT[lang].etm + " " + c[4] : TXT[lang].etm + " " + c[3]);
    check(txt.split("\n").some((l) => l.trim() === ln), tag + ": Kopyala has «" + ln + "»; text: " + txt.slice(0, 400));
  }
  if (wk) {
    const has = txt.indexOf(fmt(wk.s, lang)) >= 0 && txt.indexOf(fmt(wk.e, lang)) >= 0;
    if (opt.notes) opt.notes.push(tag + ": Kopyala text " + (has ? "names" : "does NOT name") + " the week (" + labelOf(wk, 1, lang) + "): " + JSON.stringify(txt.split("\n").slice(0, 2)));
  }
}

// an older week outside the loaded window: a loading note while the older rows are on their way, then the right data
async function runLoading(db) {
  const clock = "2027-02-20T08:00:00Z", today = bakuDay(clock), lang = "az";
  const s = await open(OWNER, { db, clock });
  const p = s.page;
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    let release, gate = new Promise((r) => (release = r)), held = 0;
    await s.context.route("https://ldkhdeehrrajvgrtieal.supabase.co/rest/v1/appts**", async (route) => {
      if (route.request().method() === "GET" && gate) { held++; await gate; }
      return route.fallback();
    });
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(400);
    const lf = await p.evaluate(() => { try { return null; } catch (e) { return null; } });
    // ‹ from «Hamısı» = last week, then back to the week of 12–18 December (outside the window: from ~25 December)
    const target = { s: "2026-12-12", e: "2026-12-18" }, off = (Date.parse(satOf(today)) - Date.parse(target.s)) / (7 * 864e5);
    await p.click('#main [data-act="pc-week"][data-n="-1"]'); await p.waitForTimeout(80);
    for (let i = 1; i < off; i++) { await p.click('#main [data-act="pc-week"][data-n="-1"]'); await p.waitForTimeout(60); }
    await p.waitForTimeout(500);
    let sc = await shot(p);
    check(sc.label && sc.label.indexOf(labelOf(target, off, lang)) >= 0, "loading: the week " + labelOf(target, off, lang) + " is chosen: " + sc.label);
    const ex = expect(db, target, F0);
    const shownN = +((sc.text.match(/Cəmi (\d+) ləğv/) || [])[1] || 0);
    check(held > 0, "loading: the older rows were asked for (held requests " + held + ")");
    check(TXT.az.load.test(sc.text), "loading: a note while the older week loads (never an incomplete week in silence): " + sc.text.slice(0, 300));
    if (shownN && shownN !== ex.n) check(TXT.az.load.test(sc.text), "loading: an incomplete count only with the note");
    gate = null; release();
    sc = await settle(p, lang, labelOf(target, off, lang));
    compare(sc, ex, lang, "loading: after the load, week " + target.s);
    // the newest weeks of that clock too (inside the window)
    for (let k = 0; k <= 2; k++) {
      await p.click('#main [data-act="pc-wall"]'); await p.waitForTimeout(100); await p.click('#main [data-act="pc-week"][data-n="1"]');
      for (let i = 0; i < k; i++) { await p.waitForTimeout(80); await p.click('#main [data-act="pc-week"][data-n="-1"]'); }
      const wk = weekAt(today, k);
      sc = await settle(p, lang, labelOf(wk, k, lang));
      compare(sc, expect(db, wk, F0), lang, "clock " + clock + " week " + k);
    }
    check(!s.errors.length, "loading: no page errors: " + s.errors.join(" | "));
    void lf;
  } finally { await s.close(); }
}

module.exports = async () => {
  const db = makeDb();
  const notes = [];
  const FA = [F0, { r: [], a: [AG2], l: [] }, { r: [R2], a: [], l: [] }, { r: [], a: [], l: [3] }, { r: [], a: [], l: [1, 2] }, { r: [R1], a: [AGENT], l: [2, 3] }];
  // Saturday 00:30 Baku: a new week has just begun
  await runClock(db, "2026-12-18T20:30:00Z", FA, "az", { copy: true, notes, toOldest: true, session: true });
  // Friday 23:30 Baku: the last minutes of a week
  await runClock(db, "2026-12-18T19:30:00Z", [F0, FA[1], FA[3]], "az", { toOldest: true });
  // mid-week, Russian, 320 px
  await runClock(db, "2026-12-23T08:00:00Z", [F0, FA[5]], "ru", { viewport: { width: 320, height: 640 }, copy: true, notes });
  await runLoading(db);
  if (notes.length) console.log("    notes:\n     " + notes.join("\n     "));
};
