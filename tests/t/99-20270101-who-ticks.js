// 01.01.2027 (owner): a tick before every name of «Kim neçə seans yazıb», all on at first; taken off → the person's bookings are in none of
// the numbers of the page. Compared with the same database where that person is kept out of the statistics by the admin (hide_stats): every tile
// and table must be equal. Kept after a restart, for this admin on this phone only; the others see no ticks; «Ləğv olunanlar», Excel and the base are as before.
const { open, check, seed, OWNER, AGENT, SPEC, R1, R2, bakuToday, uuid } = require("../lib");
module.exports = async () => {
  const t = bakuToday(), clock = t + "T08:00:00Z", db = seed(), base = db.appts[0], A2 = uuid(); db.appts = [];
  db.staff.push({ ...db.staff.find((x) => x.id === AGENT), id: A2, name: "İkinci agent" }); db.staff.forEach((x) => { x.hide_stats = false; });
  let sd = 11; const rnd = (n) => (sd = (sd * 16807) % 2147483647) % n;
  for (let i = 0; i < 220; i++) { const d = -rnd(20) + 6, w = Math.min(0, d - rnd(8)), at = bakuToday(rnd(3) ? w : 0) + "T0" + rnd(8) + ":10:00Z", st = ["wait", "wait", "wait", "cancel", "noshow"][rnd(5)];
    db.appts.push({ ...base, id: uuid(), duration: 60, reader_id: rnd(3) ? R1 : R2, date: bakuToday(d), time: String(6 + rnd(16)).padStart(2, "0") + ":00", name: "P" + (i % 70), phone: "05023456" + String(10 + (i % 70)), status: st, follow: st === "cancel" && !rnd(4) ? 3 : 0, service: ["Ruqya", "Hicama"][rnd(2)], place: ["ofis", "onlayn"][rnd(2)], created_by: [AGENT, A2, OWNER, SPEC][rnd(4)], created_at: at, updated_at: at }); }
  const copy = () => JSON.parse(JSON.stringify(db)), hid = copy(); hid.staff.find((x) => x.id === AGENT).hide_stats = true;
  const nm = db.staff.find((x) => x.id === AGENT).name;
  const go = async (s, sec) => { const p = s.page; await p.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await p.waitForTimeout(700); };
  const start = async (s) => { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1400); await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(900); };
  const snap = (p) => p.evaluate(() => { const o = {}; document.querySelectorAll("#main .todaysum").forEach((e, i) => o["tiles" + i] = e.textContent); document.querySelectorAll("#main [data-st]").forEach((e) => { o[e.dataset.st] = [...e.querySelectorAll("tr:not(.stoff)")].map((r) => [...r.cells].map((c) => c.textContent.trim()).join("|")); }); return JSON.stringify(o); });
  const tick = (p, id) => p.locator('#main [data-act="st-who"][data-id="' + id + '"]');
  const a = await open(OWNER, { db: copy(), clock, viewport: { width: 360, height: 740 } }), b = await open(OWNER, { db: hid, clock, viewport: { width: 360, height: 740 } });
  try {
    const p = a.page, q = b.page; await start(a); await start(b); await go(a, "today"); await go(b, "today");
    const all = await snap(p); check(await p.locator('#main [data-act="st-who"]').count() >= 4 && !await p.locator('#main [data-act="st-who"][aria-checked="false"]').count(), "ticks before the names, all on");
    check(await p.evaluate(() => { const r = document.querySelector('[data-st^="sess-"] tbody tr'), i = r.querySelector("i").getBoundingClientRect(), n = r.querySelector("span").getBoundingClientRect(); return i.right <= n.left && i.width >= 18 && r.querySelector("button").getBoundingClientRect().height >= 40; }), "the tick stands to the left of the name, big enough");
    await tick(p, AGENT).scrollIntoViewIfNeeded(); const y0 = (await tick(p, AGENT).boundingBox()).y; await tick(p, AGENT).click(); await p.waitForTimeout(800);
    check(Math.abs((await tick(p, AGENT).boundingBox()).y - y0) < 3, "the name stays under the finger");
    check(await tick(p, AGENT).getAttribute("aria-checked") === "false" && (await p.textContent(".stoffbar")).includes(nm), "taken off, and said above");
    for (const sec of ["today", "cweek", "cmonth"]) { await go(a, sec); await go(b, sec); const x = await snap(p), y = await snap(q); check(x === y, sec + ": the numbers are those without him\n" + x + "\n" + y); if (sec === "today") check(x !== all, "and differ from all"); }
    await p.click('#main [data-act="st-svc"][data-id="Hicama"]'); await q.click('#main [data-act="st-svc"][data-id="Hicama"]'); await p.waitForTimeout(600); await q.waitForTimeout(300); check(await snap(p) === await snap(q), "with the service filter too");
    await p.click('#main [data-act="st-svc"][data-id=""]'); await p.waitForTimeout(400);
    await p.context().grantPermissions(["clipboard-read", "clipboard-write"]); await p.click('[data-st^="sess-"] [data-act="st-copy-t"]'); await p.waitForTimeout(300); const txt = await p.evaluate(() => navigator.clipboard.readText());
    check(txt.split("\n")[0].includes("(sayılmır: " + nm + ")") && !txt.includes("\n" + nm + " - "), "the copy says who is not counted: " + txt.slice(0, 200));
    check(!a.ctl.log.some((l) => /^(POST|PATCH|DELETE) .*(staff|app_settings|appts)/.test(l)), "nothing is written to the database");
    await p.reload(); await start(a); await go(a, "today"); check(await tick(p, AGENT).getAttribute("aria-checked") === "false", "kept after a restart");
    await p.click('.stoffbar [data-act="st-who"]'); await p.waitForTimeout(700); check(await snap(p) === all && !await p.locator(".stoffbar").count(), "«Hamısını say»: everything as at first");
    // everybody off: zeros, no error
    for (const id of await p.$$eval('#main [data-act="st-who"][data-id]', (e) => e.map((x) => x.dataset.id))) { await tick(p, id).click(); await p.waitForTimeout(350); }
    check(/^0/.test(await p.textContent("#main .todaysum")), "everybody off: 0"); check(!a.errors.length && !b.errors.length, "no page errors: " + a.errors.concat(b.errors).join(" | "));
  } finally { await a.close(); await b.close(); }
  // 16:22 (owner: «ужасно выглядят имена»): nine specialists in the table squeezed the names into columns of letters. A name breaks only
  // between its words, and with two-digit numbers the whole table fits the phone without moving sideways
  for (const w of [390, 360, 320]) { const d = copy(), ids = [AGENT]; d.staff.find((x) => x.id === AGENT).name = "İlkin agent"; d.staff.find((x) => x.id === A2).name = "Nurlana"; d.readers = ["İlkin", "Əli", "Loğman", "Zeyd", "Rizvan", "Ruhanə", "Aqşin", "Tahir", "Dr. Günel"].map((n, i) => ({ ...db.readers[0], id: i ? uuid() : R1, name: n }));
    for (const n of ["Amina", "Asiya", "Nərmin", "Claude Agent"]) { const id = uuid(); ids.push(id); d.staff.push({ ...db.staff.find((x) => x.id === AGENT), id, name: n }); }
    d.appts = []; for (let i = 0; i < 300; i++) d.appts.push({ ...base, id: uuid(), duration: 60, reader_id: d.readers[i % 9].id, date: bakuToday(1 + i % 30), time: "1" + (i % 10) + ":00", name: "P" + i, phone: "0502345" + (100 + i), status: "wait", created_by: ids[(i * 7 + (i / 9 | 0)) % 5], created_at: t + "T05:00:00Z", updated_at: t + "T05:00:00Z" });
    const s = await open(OWNER, { db: d, clock, viewport: { width: w, height: 800 } }); try { await start(s); await go(s, "cweek");
      const r = await s.page.evaluate(() => { const e = document.querySelector('[data-st^="sess-"] .sttw'); return { cols: e.querySelectorAll("th.sp").length, over: e.scrollWidth - e.clientWidth, bad: [...e.querySelectorAll(".whob span")].filter((x) => { const q = document.createRange(); q.selectNodeContents(x); const lines = new Set([...q.getClientRects()].map((c) => Math.round(c.top))).size; return lines > x.textContent.trim().split(" ").length; }).map((x) => x.textContent) }; });
      check(r.cols === 9 && !r.bad.length, w + " px: no name is broken inside a word: " + JSON.stringify(r)); check(r.over <= 1, w + " px: the table fits: " + JSON.stringify(r)); } finally { await s.close(); } }
  for (const [who, extra] of [[AGENT, {}], [SPEC, {}]]) { const s = await open(who, { db: copy(), clock }); try { const p = s.page; await p.evaluate((w) => localStorage.setItem("ruqya.stwho", JSON.stringify({ [w]: { [w]: 1 } })), who); await p.reload(); await start(s);
    check(!await p.locator('#main [data-act="st-who"]').count() && !await p.locator(".stoffbar").count() && !await p.locator("tr.stoff").count(), "an agent and a specialist have no ticks"); check(!s.errors.length, s.errors.join(" | ")); } finally { await s.close(); } }
};
