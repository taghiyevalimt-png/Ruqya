// 28.12 (statistics, helper 5): the «Bugün» part of the PDF has 8 days, and a day takes more than one page. The head of every page
// of an EARLIER day said «Bugün» («Сегодня»): a page with only the tables of 26 December looked like today's numbers.
const L = require("../lib"), { check } = L;
const hook = () => { window.__tx = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { if (this.canvas.width === 1240) window.__tx.push([String(t), y, this.textAlign, this.font]); return f.apply(this, arguments); }; };
module.exports = async () => {
  for (const [lang, today, days] of [["az", "Bugün", /^(Bazar|Bazar ertəsi|Çərşənbə axşamı|Çərşənbə|Cümə axşamı|Cümə|Şənbə), \d+ (dekabr|yanvar)$/], ["ru", "Сегодня", /^(Воскресенье|Понедельник|Вторник|Среда|Четверг|Пятница|Суббота), \d+ (декабря|января)$/]]) {
    const db = L.seed(), a = db.appts[0]; db.appts.length = 0;
    for (let i = 0; i < 16; i++) { const d = new Date(Date.UTC(2026, 11, 26 + i % 8)).toISOString().slice(0, 10);
      db.appts.push(Object.assign({}, a, { id: L.uuid(), name: "P" + i, phone: "050 234 56 " + (10 + i), date: d, time: "09:00", reader_id: i < 8 ? L.R1 : L.R2, duration: 60, status: "wait", created_by: L.AGENT, created_at: d + "T04:00:00Z", updated_at: d + "T04:00:00Z" })); }
    const s = await L.open(L.OWNER, { db, lang, clock: "2027-01-02T08:00:00Z", init: [hook, null] });
    try {
      const p = s.page; p.setDefaultTimeout(30000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
      const tx = await p.evaluate(() => window.__tx), heads = tx.filter((x) => x[1] === 88 && x[2] === "right").map((x) => x[0]);
      check(heads.length > 10 && !heads.includes(today), lang + ": a page of an earlier day is headed «" + today + "»: " + heads.join(" | "));
      // every page of the days: its head = the last day title drawn before the page ended (a page starts with the head)
      let cur = "", pages = 0; const bad = [];
      for (const x of tx) { if (x[1] === 88 && x[2] === "right") { if (days.test(x[0])) { pages++; cur = x[0]; } else cur = ""; } else if (cur && /^(?:700|bold) (2[89]|3\d|4\d)px/.test(x[3]) && days.test(x[0]) && x[1] < 250 && x[0] !== cur) bad.push(x[0] + " under " + cur); }
      check(pages >= 8 && !bad.length, lang + ": " + pages + " day pages, wrong heads: " + bad.join(", "));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
