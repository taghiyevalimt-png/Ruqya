// Owner 11.12: «В статистиках отдельно внизу новая статистика: yazdı, uğurlu, ləğv для каждого xidmət отдельно (Yazdı R —
// только ruqya)» — variant B (a person a row, «Yazdı R … Ləğv G» columns); «в Excel и PDF тоже. Всё что есть в разделе
// статистика, должно быть и в Excel и PDF. Полная синхронизация». The numbers are checked against the owner's rules in
// 99-1123-stats-oracle.js; here: the table is on every section, the file has the same numbers as the screen, the file has
// «Bugün» (today and the days back) and the tiles of every period («Dövrün xülasəsi»), and the PDF draws all of it
// (99-1125-pdf-as-excel.js draws every cell of the Excel file).
const zlib = require("zlib");
const L = require("../lib");
const { check } = L;
function unzip(buf) {
  const files = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) {
    const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + nlen).toString(), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize);
    files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize;
  }
  return files;
}
const unx = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
module.exports = async () => {
  for (const lang of ["", "ru"]) {
    const db = L.seed(), t = L.bakuToday(), nowIso = new Date().toISOString();
    const mk = (o) => Object.assign({ id: L.uuid(), reader_id: L.R1, date: t, time: "00:30", duration: 30, name: "P", phone: "", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: nowIso, updated_at: nowIso }, o);
    db.appts.push(mk({ name: "H1", service: "Hicama" }), mk({ name: "H2", service: "Hicama", status: "cancel" }), mk({ name: "K1", service: "Kombo", date: L.bakuToday(3), time: "12:00" }),
      mk({ name: "M1", service: "Masaj", created_by: L.OWNER }), mk({ name: "G1", service: "Dr.Günel", status: "noshow" }));
    const s = await L.open(L.OWNER, { db, lang, clock: t + "T10:00:00Z" });   // 14:00 Baku: the 00:30 and 10:00 sessions are over
    try {
      const p = s.page, W = lang === "ru" ? { y: "Записал", u: "Успешно", l: "Отмена", today: "Сегодня", cw: "Эта неделя", tt: "Статистика по услугам" } : { y: "Yazdı", u: "Uğurlu", l: "Ləğv", today: "Bugün", cw: "Bu həftə", tt: "Xidmətlər üzrə statistika" };
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
      const read = (q) => p.evaluate((q) => [...document.querySelectorAll(q)].map((tr) => [...tr.cells].map((c) => c.textContent.replace(/\s+/g, " ").trim())), q);
      const scr = {};
      for (const sec of ["today", "cweek", "week", "cmonth", "month"]) {
        await L.goSec(p, sec); await p.waitForTimeout(250);
        check(await p.locator('#main [data-st="svc-' + (sec === "today" ? "day" : sec) + '"]').count() === 1, lang + " " + sec + ": «" + W.tt + "» is on the page");
        scr[sec] = { head: await p.evaluate(() => [...document.querySelectorAll('[data-st^="svc-"] thead tr.sub th')].map((x) => x.textContent.trim())), body: await read('[data-st^="svc-"] tbody tr'), foot: await read('[data-st^="svc-"] tfoot tr'), legend: await p.textContent('[data-st^="svc-"] .legend') };
        if (sec === "today") scr.tiles = await p.evaluate(() => [...document.querySelectorAll("#main .todaysum b")].map((x) => x.textContent.trim()));
        if (sec === "cweek") scr.wtiles = await p.evaluate(() => [...document.querySelectorAll("#main .pertot b, #main .newret b")].map((x) => x.textContent.trim()));
      }
      const LT = lang === "ru" ? { R: "Р", H: "Х", K: "К", M: "М", G: "G" } : { R: "R", H: "H", K: "K", M: "M", G: "G" };   // ru: the letters of the Russian names
      const td = scr.today, hi = (lab) => td.head.indexOf(lab.replace(/ ([RHKMG])$/, (m, c) => " " + LT[c])) + 1, row = (nm) => td.body.find((r) => r[0] === nm) || [];
      check(td.head.length === 15 && td.head[0] === W.y + " " + LT.R && td.head[5] === W.u + " " + LT.R && td.head[14] === W.l + " G", lang + ": «Yazdı R» … «Ləğv G»: " + td.head.join(","));
      check(td.legend.indexOf(LT.R + " — ") === 0 && /G — Dr\.Günel/.test(td.legend), lang + ": the letters are explained: " + td.legend);
      const nur = row("Nurlana"), adm = row("Admin");
      check(+nur[hi(W.y + " H")] === 2 && +nur[hi(W.u + " H")] === 1 && +nur[hi(W.l + " H")] === 1 && +nur[hi(W.y + " K")] === 1 && +nur[hi(W.u + " K")] === 0 && +nur[hi(W.l + " G")] === 1, lang + ": Nurlana per service: " + JSON.stringify(nur));
      check(+adm[hi(W.y + " M")] === 1 && +adm[hi(W.u + " M")] === 1, lang + ": Admin's massage: " + JSON.stringify(adm));
      // «Kopyala» for WhatsApp: «Nurlana - yazdı: Ruqya 1, Hicama 2; …» (the service by its name, not «yazdı h 2»)
      if (!lang) {
        await L.goSec(p, "today"); await p.waitForTimeout(200);
        await p.evaluate(() => { window.__cp = []; document.execCommand = function (c) { if (c === "copy") window.__cp.push(String(document.activeElement && document.activeElement.value || getSelection().toString())); return true; }; try { Object.defineProperty(navigator, "clipboard", { value: { writeText: (t) => { window.__cp.push(t); return Promise.resolve(); } } }); } catch (e) {} });
        await p.click('[data-st^="svc-"] [data-act="st-copy-t"]'); await p.waitForTimeout(300);
        const cp = await p.evaluate(() => window.__cp.join("\n"));
        check(/Nurlana - yazdı: Ruqya 1, Hicama 2, Kombo 1, Dr\.Günel 1; uğurlu: Ruqya 1, Hicama 1; ləğv: Hicama 1, Dr\.Günel 1/.test(cp), "WhatsApp copy names the services: " + cp);
      }
      // the file
      await L.goSec(p, "cweek"); await p.waitForTimeout(200);
      await p.click('[data-act="xls"]'); await p.waitForSelector("a[download]", { timeout: 20000 });
      const [dl] = await Promise.all([p.waitForEvent("download"), p.click("a[download]")]);
      const X = unzip(require("fs").readFileSync(await dl.path()));
      const names = [...X["xl/workbook.xml"].matchAll(/<sheet name="([^"]+)"/g)].map((m) => unx(m[1]));
      const rows = (n) => [...(X["xl/worksheets/sheet" + (names.indexOf(n) + 1) + ".xml"] || "").matchAll(/<row [^>]*>(.*?)<\/row>/g)].map((r) => [...r[1].matchAll(/<c [^>]*?(?:\/>|>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([^<]*)<\/t><\/is>)<\/c>)/g)].map((m) => (m[1] != null ? m[1] : m[2] != null ? unx(m[2]) : "")));
      check(names[0] === W.today, lang + ": the file starts with «" + W.today + "»: " + names.join(","));
      const part = (sheet, title) => { const r = rows(sheet), i = r.findIndex((x) => x[0] === title); return i < 0 ? null : r.slice(i + 1); };
      const cmp = (sheet, sc, what) => {
        const r = part(sheet, W.tt); check(r, lang + " " + what + ": «" + W.tt + "» is in the file"); if (!r) return;
        const hd = r[1].filter((x) => x !== ""), body = r.slice(2, 2 + sc.body.length), foot = r[2 + sc.body.length], lg = r[3 + sc.body.length];
        check(JSON.stringify(hd) === JSON.stringify(sc.head), lang + " " + what + ": the same columns: " + JSON.stringify([hd, sc.head]));
        check(JSON.stringify(body.map((x) => x.map(String))) === JSON.stringify(sc.body), lang + " " + what + ": the same rows: " + JSON.stringify([body, sc.body]));
        check(JSON.stringify(foot.map(String)) === JSON.stringify(sc.foot[0]), lang + " " + what + ": the same total");
        check(lg && lg[0] === sc.legend, lang + " " + what + ": the letters explained under it: " + JSON.stringify(lg));
      };
      cmp(W.today, scr.today, "Bugün");
      cmp(W.cw, scr.cweek, "Bu həftə");
      // «Bugün» sheet: today and the 7 days back, each with the tiles of the day
      const bt = rows(W.today).map((r) => r[0]);
      check(bt.filter((x) => /— /.test(x) || /^\S+, /.test(x)).length >= 8 || bt.filter((x) => x === (lang === "ru" ? "Итоги дня" : "Günün xülasəsi")).length === 8, lang + ": «Bugün» has 8 days: " + bt.filter((x) => /xülasəsi|Итоги/.test(x)).length);
      const ds = part(W.today, lang === "ru" ? "Итоги дня" : "Günün xülasəsi");
      check(ds && JSON.stringify(ds[1].slice(1).map(String)) === JSON.stringify(scr.tiles), lang + ": the day's tiles in the file = the screen: " + JSON.stringify([ds && ds[1], scr.tiles]));
      // a period's tiles («Dövrün xülasəsi»): this period and the one before
      const ps = part(W.cw, lang === "ru" ? "Итоги периода" : "Dövrün xülasəsi");
      check(ps && ps.length > 4 && JSON.stringify(ps.slice(1, 4).map((x) => String(x[1]))) === JSON.stringify(scr.wtiles.slice(0, 3)), lang + ": the week's tiles in the file = the screen: " + JSON.stringify([ps && ps.slice(1, 4), scr.wtiles]));
      await p.click('#sheet [data-act="close"]').catch(() => {});
      check(!s.errors.length, lang + ": no page errors: " + s.errors.join("; "));
    } finally { await s.close(); }
  }
};
