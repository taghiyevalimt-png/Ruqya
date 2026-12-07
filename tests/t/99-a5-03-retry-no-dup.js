// A5-03 / A5-04 (found by the independent «breaker» of audit 5): (1) the server stores a sale (or a booking) but the
// answer is lost: the app took it back and reopened the window — saving again wrote a SECOND row; (2) a sale saved
// while the network was down was lost when the page was reloaded (bookings had a draft, sales did not).
// Now a retry reuses the same ids (the server keeps one row) and an unconfirmed sale is kept on the phone.
const { open, check, OWNER, seed, R1, bakuToday } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString(); db.appts = [];
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    // (1)/(3) the sale parts are gone with Kassa (removed by the owner 07.12)
    // (2) booking: stored, answer lost, «Geri aç», «Yaz» again
    let loseA = true;
    await p.route("**/rest/v1/appts*", async (r) => {
      if (r.request().method() === "POST" && loseA) { loseA = false; const b = JSON.parse(r.request().postData()); (Array.isArray(b) ? b : [b]).forEach((x) => db.appts.push({ status: "wait", place: "ofis", follow: 0, duration: 90, ...x, created_by: OWNER, created_at: now, updated_at: now })); return r.abort("connectionreset"); }
      return r.fallback();
    });
    await p.click('#tabs [data-tab="day"]'); await p.click("#fab"); await p.locator("#f-name").waitFor();
    await p.selectOption("#f-reader", R1); await p.fill("#f-name", "Təkrar Yoxdur"); await p.fill("#f-phone", "050 123 45 67"); await p.fill("#f-time", "20:00");
    await p.click('[data-act="save-appt"]'); await p.waitForTimeout(1500);
    await p.locator('[data-act="draft-open"]').waitFor({ timeout: 15000 }); await p.click('[data-act="draft-open"]'); await p.locator("#f-name").waitFor();
    await p.click('[data-act="save-appt"]'); await p.waitForTimeout(800);
    const err = await p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; });
    check(!err, "no «this time is busy» with the patient's own booking: " + err);
    check(db.appts.filter((a) => a.name === "Təkrar Yoxdur").length === 1, "one booking in the database: " + db.appts.filter((a) => a.name === "Təkrar Yoxdur").length);
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
