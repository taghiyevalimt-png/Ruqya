// 17.12 (3): the PDF on an iPhone. Safari limits the memory of all canvases together (~384 MB) and of one canvas
// (~16.7 Mpx); past that a page comes out blank or the tab is closed. Before, every A4 page (1240×1754) stayed a live
// canvas until the whole file was put together — a long report held them all at once. Now each page is turned into
// JPEG bytes as soon as it is finished and its canvas is released (0×0): at most one page canvas lives at a time.
// PDF_OUT=<file> keeps the PDF (to compare the pages before and after the change).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), db = L.seed();
  // many sessions over two months: long tables (several pages per sheet), 6+ pages in all
  for (let i = 0; i < 160; i++) {
    const d = L.bakuToday(-(i % 55)), iso = d + "T0" + (5 + (i % 4)) + ":00:00Z";
    db.appts.push({ id: L.uuid(), reader_id: i % 2 ? L.R1 : L.R2, date: d, time: String(9 + (i % 9)).padStart(2, "0") + ":00", duration: 60, name: "Pasiyent " + i, phone: "050 2" + String(100000 + i).slice(1) + "0", price: 50 + (i % 5) * 10, share: 0, status: i % 7 === 3 ? "cancel" : "wait", note: "", settled: false, service: ["Ruqya", "Hicama", "Masaj", "Kombo"][i % 4], confirmed: false, place: "ofis", follow: 0, created_by: i % 3 ? L.AGENT : L.OWNER, created_at: iso, updated_at: iso });
  }
  // a fixed clock (the page foot says «Hazırlanıb: date time»): the same file every run
  const init = [() => {
    // live pixels of the A4 page canvases: a canvas counts while it has a size; the most at one time is kept
    const live = new Map(); window.__cvMax = 0; window.__cvMaxN = 0; window.__cvNow = () => { let s = 0, n = 0; live.forEach((v) => { if (v) { s += v; n++; } }); return [s, n]; };
    const W = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "width"), H = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "height");
    const upd = (c) => { const w = W.get.call(c), h = H.get.call(c); if (w === 1240 || h === 1754 || live.has(c)) { live.set(c, w * h); const [s, n] = window.__cvNow(); if (s > window.__cvMax) window.__cvMax = s; if (n > window.__cvMaxN) window.__cvMaxN = n; } };
    Object.defineProperty(HTMLCanvasElement.prototype, "width", { configurable: true, get: W.get, set: function (v) { W.set.call(this, v); upd(this); } });
    Object.defineProperty(HTMLCanvasElement.prototype, "height", { configurable: true, get: H.get, set: function (v) { H.set.call(this, v); upd(this); } });
  }, null];
  const s = await L.open(L.OWNER, { db, init, clock: new Date(t + "T08:00:00Z").getTime(), viewport: { width: 390, height: 844 } });
  try {
    const p = s.page;
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(800);
    await p.click('[data-act="pdf"]'); await p.locator('#sheet a.primary[download$=".pdf"]').waitFor({ timeout: 60000 });
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click('#sheet a.primary[download$=".pdf"]')]);
    const buf = require("fs").readFileSync(await dl.path()), all = buf.toString("latin1");
    if (process.env.PDF_OUT) require("fs").writeFileSync(process.env.PDF_OUT, buf);
    const pages = (all.match(/\/Type \/Page\b/g) || []).length, jpegs = (all.match(/\/Filter \/DCTDecode/g) || []).length;
    check(all.startsWith("%PDF-1.4") && all.trimEnd().endsWith("%%EOF") && pages >= 6 && jpegs === pages, "a real PDF of 6+ pages: " + pages + " pages, " + jpegs + " pictures");
    const xr = /startxref\n(\d+)/.exec(all); check(xr && +xr[1] === all.indexOf("xref\n0 "), "the cross-reference offset is right");
    const m = await p.evaluate(() => ({ max: window.__cvMax, maxN: window.__cvMaxN, now: window.__cvNow() }));
    const page = 1240 * 1754;
    check(m.maxN <= 1 && m.max <= page, "at most one A4 page canvas alive at a time (was every page at once): " + m.maxN + " canvases, " + (m.max / 1e6).toFixed(1) + " Mpx for " + pages + " pages");
    check(m.now[0] === 0, "the page canvas is released (0×0) when the file is made: " + m.now[0] + " px still held");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
