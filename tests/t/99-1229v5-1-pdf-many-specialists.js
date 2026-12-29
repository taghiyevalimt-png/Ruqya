// PDF with many specialists: a table wider than the page narrowed every number column by the same share — the narrow
// ones («Cəmi», short names) lost their digits: «1…» instead of 198. A number in the file must never be cut.
const L = require("../lib"), { check } = L;
const hook = () => { window.__tx = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t) { if (this.canvas.width === 1240) window.__tx.push(String(t)); return f.apply(this, arguments); }; };
const N = +process.env.V5_N || 18;
module.exports = async () => {
  const t = "2026-12-29", db = L.seed(), a = db.appts[0], names = ["Əli", "Məhəmmədəli", "Abdurrahman", "Dr. Günel", "Fatimə Quliyeva", "Nurəddin", "İbrahimxəlil", "Zeynəbxanım", "Şəmsəddin", "Əbdülkərim", "Xədicə", "Seyfəddin", "Gülnarə", "Ömər", "Tacəddin", "Nəsrəddin", "Rüfət", "Səbinə", "Turan", "Üzeyir"];
  while (db.readers.length < N) db.readers.push(Object.assign({}, db.readers[0], { id: L.uuid(), sort: db.readers.length + 1 }));
  db.readers.forEach((r, i) => { r.name = names[i]; }); db.appts.length = 0;
  for (let i = 0; i < N * 11; i++) db.appts.push(Object.assign({}, a, { id: L.uuid(), reader_id: db.readers[i % N].id, date: "2026-12-" + (26 + i % 4), time: 9 + (i % 9) + ":00", duration: 60, name: "Pasiyent " + i, phone: "050 234 " + (1000 + i), status: "wait", created_by: L.AGENT, created_at: "2026-12-27T08:00:00Z", updated_at: "2026-12-27T08:00:00Z" }));
  const s = await L.open(L.OWNER, { db, clock: t + "T10:00:00Z", init: [hook, null] });
  try {
    const p = s.page; p.setDefaultTimeout(60000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500); await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
    const o = await p.evaluate(() => ({ cut: window.__tx.filter((x) => /^[\d%]*…$/.test(x)), full: window.__tx.filter((x) => x === "198").length, w: window.__tx.filter((x) => /…$/.test(x)) }));
    if (process.env.PDF_OUT) { const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#sheet a[download]")]); require("fs").copyFileSync(await dl.path(), process.env.PDF_OUT); console.log([...new Set(o.w)].join(" | ")); }
    check(!o.cut.length, "numbers cut in the PDF: " + o.cut.length + " («" + [...new Set(o.cut)].join("», «") + "»)");
    if (N === 18) check(o.full >= 4, "the total 198 is written whole: " + o.full);
  } finally { await s.close(); }
};
