// 08.12 (owner, queue item 11): the patients' sections in one row that scrolls sideways — «Filtr» first, then
// Pasiyentlər / Mənim / Ləğv olunanlar / Təsdiq / Qayıtmayanlar / Nömrəsiz (before: 3 rows + «Filtr» under them);
// the chosen section is always in sight; the chosen filter is written under the row.
// 08.12 (owner: «в блоках делай сплошные цвета, не только слева немножко»; 21:29: «У каждого специалиста должны быть
// свои цвета блоков только. Исключения: вип золотой, отмененные черный»): a calendar block is wholly in its
// specialist's colour with white text, the status written as a word; cancelled black.
const { open, check, OWNER, AGENT, seed, uuid, bakuToday, R1, R2 } = require("../lib");
const lum = (c) => { const p = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
module.exports = async () => {
  for (const [w, lang, look] of [[390, "", "sand"], [320, "ru", "night"]]) {
    const db = seed(), t = bakuToday(), now = new Date().toISOString(); db.appts = [];
    const mk = (rid, time, name, st, conf) => db.appts.push({ id: uuid(), reader_id: rid, date: t, time, duration: 60, name, phone: "050 " + time.replace(":", "") + " 22 33", price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: conf, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now });
    mk(R1, "10:00", "Bitən", "wait", true); mk(R2, "11:00", "Gözləyən", "wait", false); mk(R1, "13:00", "Ləğv olan", "cancel", false); mk(R2, "15:00", "Təsdiqli", "wait", true);
    const s = await open(OWNER, { db, clock: t + "T08:30:00Z", lang, viewport: { width: w, height: 760 }, init: [(l) => { try { localStorage.setItem("ruqya.look", l); } catch (e) {} }, look] });
    try {
      const p = s.page, tag = w + (lang || "az") + " " + look + ": "; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      // solid blocks
      const ev = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => { const c = getComputedStyle(e); const col = e.closest(".col"); return { cls: e.className, rid: col ? col.dataset.id : "", bg: c.backgroundColor, fg: getComputedStyle(e.querySelector("b")).color, bl: c.borderLeftWidth }; }));
      check(ev.length >= 3, tag + "blocks drawn: " + ev.length);
      const bgs = new Set(ev.map((e) => e.bg));
      // 08.12 21:29 (owner): the specialist's own colour, whole block; cancelled black; the status only as a word
      const live = ev.filter((e) => !/sk-bad/.test(e.cls)), dead = ev.filter((e) => /sk-bad/.test(e.cls));
      check(live.every((e) => !/255, 255, 255|rgba\(0, 0, 0, 0\)/.test(e.bg) && e.fg === "rgb(255, 255, 255)" && cr(e.bg, e.fg) >= 4.5 && parseFloat(e.bl) < 2), tag + "each block wholly in a colour, white text, readable: " + JSON.stringify(ev.map((e) => [e.cls.match(/sk-\w+/)[0], e.rid, e.bg])));
      const byR = {}; live.forEach((e) => { (byR[e.rid] = byR[e.rid] || new Set()).add(e.bg); });
      check(Object.values(byR).every((x) => x.size === 1) && new Set(live.map((e) => e.bg)).size === Object.keys(byR).length && Object.keys(byR).length >= 2, tag + "one colour per specialist, whatever the status; different specialists, different colours: " + JSON.stringify(Object.entries(byR).map(([k, v]) => [k.slice(0, 4), [...v]])));
      check(dead.length >= 1 && dead.every((e) => e.bg === "rgb(0, 0, 0)"), tag + "cancelled: black: " + JSON.stringify(dead.map((e) => e.bg)));
      // patients: one row
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(900);
      const r = await p.evaluate(() => { const pr = document.querySelector("#main .prow"); if (!pr) return null; const k = [...pr.children].map((b) => { const q = b.getBoundingClientRect(); return { t: b.dataset.act + ":" + (b.dataset.id || ""), top: Math.round(q.top), h: q.height }; });
        const first = document.querySelector("#plist .card, #plist .pcard, #plist [data-act]"); return { k, scrolls: pr.scrollWidth > pr.clientWidth, h: pr.getBoundingClientRect().height, listTop: first ? first.getBoundingClientRect().top : 9999, oldRows: document.querySelectorAll("#main .psec").length }; });
      check(r && r.oldRows === 0, tag + "the old 3-row block is gone");
      check(r.k[0].t === "pf-open:" && r.k.filter((x) => x.t.startsWith("p-sec")).length >= 5, tag + "«Filtr» first, then the sections: " + r.k.map((x) => x.t).join(","));
      check(new Set(r.k.map((x) => x.top)).size === 1 && r.h <= 52 && r.k.every((x) => x.h >= 44), tag + "all in one row, 44 px tall buttons: " + JSON.stringify(r.k.map((x) => [x.top, x.h])));
      check(r.scrolls, tag + "the row scrolls sideways");
      // the last section chosen: in sight; kept after the list redraws
      const last = r.k[r.k.length - 1].t.split(":")[1];
      await p.click('#main .prow [data-act="p-sec"][data-id="' + last + '"]'); await p.waitForTimeout(600);
      const vis = await p.evaluate(() => { const pr = document.querySelector("#main .prow"), on = pr.querySelector('[aria-pressed="true"]'), a = on.getBoundingClientRect(), b = pr.getBoundingClientRect(); return { id: on.dataset.id, ok: a.left >= b.left - 1 && a.right <= b.right + 1 }; });
      check(vis.id === last && vis.ok, tag + "the chosen section is in sight after the redraw: " + JSON.stringify(vis));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
