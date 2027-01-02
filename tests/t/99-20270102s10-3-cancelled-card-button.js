// The card of a cancelled booking on a phone (02.01.2027): «Yeni qəbul yaz» stood in three lines, squeezed between «Zəng» and «Wp».
const { open, seed, check, OWNER } = require("../lib");
module.exports = async () => {
  const bad = [];
  for (const [w, lang] of [[360, ""], [390, ""], [320, "ru"]]) {
    const db = seed(); Object.assign(db.appts[0], { date: "2027-01-20", status: "cancel", follow: 1, cancelled_by: OWNER, cancelled_at: "2027-01-19T08:00:00Z" });
    const s = await open(OWNER, { db, lang, clock: "2027-01-20T09:10:00Z", viewport: { width: w, height: 760 } }), p = s.page; p.setDefaultTimeout(30000);
    try {
      await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(500); await p.click('[data-act="view"][data-id="list"]'); await p.locator('#main [data-act="view-appt"]').first().click(); await p.locator("#sheet .ccontact").waitFor();
      const r = await p.$$eval("#sheet .ccontact > *", (es) => es.map((e) => { const g = document.createRange(); g.selectNodeContents(e); return [e.textContent.trim(), new Set([...g.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size]; }));
      r.forEach((x) => { if (x[1] > 1) bad.push(w + " " + (lang || "az") + ": «" + x[0] + "» in " + x[1] + " lines"); }); if (r.length < 3) bad.push("buttons: " + r.length);
      if (s.errors.length) bad.push(s.errors.join());
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("; "));
};
