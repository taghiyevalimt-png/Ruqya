// 19.12 (owner 18:26): «на видных местах везде надо объяснения всему писать подробно» — every block of Statistika (the
// screen) has an always-visible note: what each number is and why two numbers differ. The owner's own example must be
// explained at the agents' table: an agent with 1 «Yazdı» and 5 «Ləğv» in a week — the 5 were written long ago (Ləğv is
// by the SESSION day), the 1 was written in that week (Yazdı by the day WRITTEN). The notes say the real numbers of the
// screen, fit 320 px with no sideways scroll, are in Russian too, and the rules box is no longer folded.
const fs = require("fs");
const { open, check, seed, uuid, goSec, OWNER, AGENT, SPEC, R1 } = require("../lib");
const SHOTS = process.env.ST_SHOTS || "";   // a folder: screenshots of the notes (light/dark, az/ru)
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: "2026-12-15", time: "10:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: "2026-12-05T06:00:00.000Z", updated_at: "2026-12-05T06:00:00.000Z" }, o);
let ph = 0; const P = () => "050 500 00 " + String(10 + ph++);
const mkDb = () => {
  const db = seed();
  db.appts.push(
    // last week (12–18 Dec): 5 cancelled sessions of Nurlana, all written on 5 Dec …
    ap({ name: "C1", phone: P(), date: "2026-12-13" }), ap({ name: "C2", phone: P(), date: "2026-12-14" }),
    ap({ name: "C3", phone: P(), date: "2026-12-15" }), ap({ name: "C4", phone: P(), date: "2026-12-16", status: "noshow" }),
    ap({ name: "C5", phone: P(), date: "2026-12-17", follow: 2 }),
    // … one «Satış edildi» (not a cancellation: Uğurlu) …
    ap({ name: "S1", phone: P(), date: "2026-12-16", time: "12:00", follow: 3 }),
    // … and 1 booking written IN that week (for a later day)
    ap({ name: "W1", phone: P(), date: "2026-12-24", status: "wait", created_at: "2026-12-14T07:00:00.000Z" }),
    // the specialist wrote one himself in that week: in «Kim neçə seans yazıb», not in «Yazdı»
    ap({ name: "SP", phone: P(), date: "2026-12-23", status: "wait", created_by: SPEC, created_at: "2026-12-14T08:00:00.000Z" }),
  );
  return db;
};
const txt = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; }, sel);
const ready = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500); await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); };
// every note is shown (not folded, not hidden), and nothing on the page scrolls sideways at this width
const visibleFit = (p, sels) => p.evaluate((sels) => {
  const bad = [];
  for (const s of sels) { const e = document.querySelector(s); if (!e) { bad.push(s + ": missing"); continue; }
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (!(r.height > 20 && r.width > 200) || cs.visibility === "hidden" || cs.display === "none" || e.closest("details:not([open])")) bad.push(s + ": not visible " + r.width + "x" + r.height);
    if (e.scrollWidth > e.clientWidth + 1) bad.push(s + ": overflows " + e.scrollWidth + ">" + e.clientWidth);
    const fs = parseFloat(cs.fontSize); if (fs < 12.5 || fs > 15) bad.push(s + ": font " + fs); }
  const w = document.documentElement.clientWidth, m = document.querySelector("#main");
  if (document.documentElement.scrollWidth > w + 1) bad.push("page scrolls sideways " + document.documentElement.scrollWidth + ">" + w);
  if (m && m.scrollWidth > m.clientWidth + 1) bad.push("#main scrolls sideways " + m.scrollWidth + ">" + m.clientWidth);
  return bad;
}, sels);
const NOTES = ["#main .sttiles", "#main .stnewret", "#main .stsess", "#main .stbig", "#main .stsvcw", "#main .rulesbox", "#main .stsvcwhy"];
const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true });
  for (const [sel, suf] of [["#main .sttiles", "tiles"], ["#main .stbig", "big"], ["#main .rulesbox", "rules"]]) {
    await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center" }), sel); await p.waitForTimeout(150);
    await p.screenshot({ path: SHOTS + "/" + name + "-" + suf + ".png" }); } };

module.exports = async () => {
  // admin, Azerbaijani, 320 px
  {
    const s = await open(OWNER, { db: mkDb(), clock: "2026-12-19T08:00:00Z", colorScheme: "light", viewport: { width: 320, height: 700 } });
    try {
      const p = s.page; await ready(p); await goSec(p, "week"); await p.waitForTimeout(400);
      const hd = await txt(p, "#main .sthead"); check(/12 dekabr/.test(hd) && /18 dekabr/.test(hd), "last week: " + hd);
      const tiles = await p.$$eval("#main .pertot b.num", (xs) => xs.map((x) => x.textContent.trim()).join("|"));
      check(tiles === "1|1|5", "Yazdı 1, Uğurlu 1 (the «Satış edildi»), Ləğv 5: " + tiles);
      const t = await txt(p, "#main .sttiles");
      check(/Bu rəqəmlər necə sayılır/.test(t) && /Yazdı — bu dövrdə yazılan qəbullar: yazıldığı günə görə/.test(t) && /seansın gününə görə/.test(t), "tiles: what each number is: " + t);
      check(/«Satış edildi» \(✅✅✅\) da «Uğurlu»dur/.test(t), "tiles: why Uğurlu includes «Satış edildi»: " + t);
      check(/Bu dövrün 5 ləğvinin hamısı dövrdən əvvəl yazılıb \(seansı bu dövrə düşüb\)/.test(t), "tiles: the real split of the 5 cancellations: " + t);
      check(/«Ləğv olunanlar» siyahısında bu həftə seçiləndə «Cəmi» ilə eynidir/.test(t), "tiles: equal to the list's «Cəmi»: " + t);
      const b = await txt(p, "#main .stbig");
      check(/1 «Yazdı»sı və 5 «Ləğv»i ola bilər/.test(b) && /Bu səhv deyil/.test(b), "agents' table: the owner's example: " + b);
      check(/Məsələn, Nurlana: «Yazdı» 1, «Ləğv» 5\. Bu 5 ləğvdən 5 qəbul dövrdən əvvəl yazılıb/.test(b), "agents' table: with the agent's own numbers: " + b);
      check(/· — mütəxəssis qəbulu özü yazıb/.test(b) && /Müraciət WP \/ SŞ/.test(b) && /Uğurlu seans/.test(b), "agents' table: ·, Müraciət, Uğurlu seans: " + b);
      check(/mütəxəssislərin özünün yazdığı 1 qəbul da var/.test(await txt(p, "#main .stsess")), "«Kim neçə seans yazıb»: the specialist's own one: " + await txt(p, "#main .stsess"));
      check(/Qayıdanların payı = Qayıdan ÷/.test(await txt(p, "#main .stnewret")), "Yeni / Qayıdan explained");
      check(/«Xidmətlər» sütunları başqa şeydir/.test(await txt(p, "#main .stsvcw")), "«Xidmətlər üzrə» explained");
      // the rules: not folded any more, and complete
      check(await p.locator("#main details.rulesbox").count() === 0 && await p.locator("#main div.rulesbox").count() === 1, "rules box always open");
      const ru = await txt(p, "#main .rulesbox");
      check(/şənbə günü başlayır, cümə günü bitir/.test(ru) && /ayın 1-dən son gününə qədər/.test(ru) && /«Satış edildi» \(✅✅✅\)/.test(ru) && /«Gəlmədi» qəbulunda ✅✅✅ olsa da, o «Ləğv» qalır/.test(ru) && /Rezerv/.test(ru) && /nöqtə/.test(ru) && /↑↓/.test(ru), "rules complete: " + ru);
      // places on the page: tiles note right under the tiles; the agents' note right under «Ümumi cədvəl»
      const order = await p.evaluate(() => { const q = (s) => document.querySelector(s), after = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & 4));
        return [after(q("#main .pertot"), q("#main .sttiles")), after(q("#main .sttiles"), q('#main [data-st^="sess-"]')), q('#main [data-st^="big-"]').nextElementSibling === q("#main .stbig"), q('#main [data-st^="sess-"]').nextElementSibling === q("#main .stsess")]; });
      check(order.every(Boolean), "notes at their blocks: " + order);
      const bad = await visibleFit(p, NOTES); check(!bad.length, "visible and fit 320 px: " + bad.join("; "));
      await shot(p, "az-light-week");
      // «Bugün»
      await goSec(p, "today"); await p.waitForTimeout(300);
      check(/Seans — günün ləğv olunmamış seansları/.test(await txt(p, "#main .sttiles")) && /‹ ilə son 7 günə/.test(await txt(p, "#main .sttiles")), "Bugün: its own tiles explained");
      check(await p.locator("#main .stbig").count() === 1 && await p.locator("#main .stsess").count() === 1, "Bugün: the tables explained too");
      // the service filter: what it does; the list equality is not claimed while it is on
      await goSec(p, "week"); await p.waitForTimeout(300);
      await p.click('#main [data-act="st-svc"][data-id="Masaj"]'); await p.waitForTimeout(400);
      check(/yalnız seçilən xidmətlərin qəbullarını sayır/.test(await txt(p, "#main .stsvcwhy")) && /Excel və PDF-də filtr yoxdur/.test(await txt(p, "#main .stsvcwhy")), "filter explained");
      check(!/«Ləğv olunanlar»/.test(await txt(p, "#main .sttiles")), "no list-equality line with a service filter");
      await p.click('#main [data-act="st-svc"][data-id=""]'); await p.waitForTimeout(300);
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
  // Russian, dark theme
  {
    const s = await open(OWNER, { db: mkDb(), clock: "2026-12-19T08:00:00Z", lang: "ru", colorScheme: "dark", viewport: { width: 320, height: 700 } });
    try {
      const p = s.page; await ready(p); await goSec(p, "week"); await p.waitForTimeout(400);
      const t = await txt(p, "#main .sttiles");
      check(/Как считаются эти числа/.test(t) && /Отмен этого периода — 5, и все записаны ещё до него/.test(t) && /«Продажа сделана» \(✅✅✅\) — тоже «Успешно»/.test(t), "ru tiles: " + t);
      const b = await txt(p, "#main .stbig");
      check(/Например, Nurlana: «Записал» 1, «Отмена» 5/.test(b) && /Это не ошибка/.test(b), "ru agents' table: " + b);
      const all = await p.evaluate(() => [...document.querySelectorAll("#main .stwhy, #main .rulesbox, #main .stsvcwhy")].map((e) => e.textContent).join(" "));
      check(!/yazıldığı|seansın gününə|Məsələn|necə sayılır|necə oxunur/.test(all), "ru: no Azerbaijani left in the notes");
      const bad = await visibleFit(p, NOTES); check(!bad.length, "ru: visible and fit 320 px: " + bad.join("; "));
      await shot(p, "ru-dark-week");
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
  // a sales agent: told he sees only his own numbers
  {
    const s = await open(AGENT, { db: mkDb(), clock: "2026-12-19T08:00:00Z", viewport: { width: 320, height: 700 } });
    try {
      const p = s.page; await ready(p); await goSec(p, "week"); await p.waitForTimeout(400);
      check(/Siz yalnız öz rəqəmlərinizi görürsünüz/.test(await txt(p, "#main .sttiles")) && /Siz yalnız öz sətrinizi görürsünüz/.test(await txt(p, "#main .stbig")), "agent view explained");
      const bad = await visibleFit(p, ["#main .sttiles", "#main .stbig"]); check(!bad.length, "agent: fits: " + bad.join("; "));
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
  // a specialist: «Sizə kim neçə seans yazıb» explained
  {
    const s = await open(SPEC, { db: mkDb(), clock: "2026-12-19T08:00:00Z", viewport: { width: 320, height: 700 } });
    try {
      const p = s.page; await ready(p); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(300);
      await p.click('#main .sthead [data-act="st-wnav"][data-n="-1"]'); await p.waitForTimeout(400);
      const t = await txt(p, "#main .stspec");
      check(/Yazdı — bu dövrdə sizə yazılan qəbullar, yazıldığı günə görə/.test(t) && /1 «Yazdı»sı və 5 «Ləğv»i/.test(t) && /«Satış edildi» \(✅✅✅\) «Uğurlu» sayılır/.test(t), "specialist: " + t);
      const bad = await visibleFit(p, ["#main .stspec"]); check(!bad.length, "specialist: fits: " + bad.join("; "));
      check(!s.errors.length, "no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
};
