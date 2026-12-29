// 29.12 (helper 6): the phone closed the app before the answer came; the server had the booking. Before the app was opened again a
// colleague moved it: «Yadda saxlanmayan qəbul» was shown, and «Geri aç» + «Yaz» put the old time back over the new one, silently.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const retry of [0, 1]) {
    const s = await L.open(L.AGENT, { db: L.seed() });
    try {
      const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      let hold = 1, drop = retry;   // drop: the first try never reaches the server; hold: it is stored, the answer never comes
      await s.context.route("**/rest/v1/appts*", (r) => { if (r.request().method() === "POST") { if (drop) { drop = 0; return r.abort("connectionreset"); } if (hold) r.fulfill = () => new Promise(() => {}); } return r.fallback(); });
      const d = L.bakuToday(6); await p.click("#fab"); await p.fill("#f-line", "Leyla 050 999 01 02 " + d.slice(8) + "." + d.slice(5, 7) + " 12:00 Əli"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
      if (retry) { await p.click('[data-act="draft-open"]'); await p.locator("#f-name").waitFor(); await p.waitForTimeout(700); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700); }
      const row = s.db.appts.find((a) => a.name === "Leyla"); check(row, "the server has it");
      hold = 0; await p.goto("about:blank"); row.time = "17:00"; row.updated_at = new Date().toISOString();   // the app is gone; a colleague moves the booking
      await p.goto(s.base); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1800);
      const n = await p.locator(".draftbox").count();
      if (n && !retry) { await p.click('[data-act="draft-open"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700); }
      if (!retry) check(row.time === "17:00" && s.db.appts.find((a) => a.id === row.id).time === "17:00", "the colleague's time stands: " + s.db.appts.find((a) => a.id === row.id).time);
      if (!retry) check(n === 0, "a booking that was saved is not offered as unsaved: " + n);
      else check(n === 1, "a second try may hold something newer: still offered");
    } finally { await s.close(); }
  }
};
