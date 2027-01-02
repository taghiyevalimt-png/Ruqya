// 02.01.2027 (round 9, helper 10): the hour of a break cleared with the phone's own «Clear» and the window saved: the break was written with
// the hour that was no longer on the screen («Başlama və bitmə saatını seçin» could never be seen). Now it is asked for, also after the window is redrawn.
const { open, check, seed, uuid, OWNER, R1 } = require("../lib");
module.exports = async () => {
  const clock = "2027-01-20T06:00:00Z", day = "2027-01-20", db = seed(), bad = [], ok = (c, m) => { if (!c) bad.push(m); }; db.appts = [];
  db.breaks = [{ id: uuid(), reader_id: R1, title: "Nahar", start_time: "13:00", end_time: "14:00", days: null, date_from: day, date_to: day, skip: null, mday: null, created_at: "2027-01-01T00:00:00Z" }];
  const s = await open(OWNER, { db, clock }), p = s.page; p.setDefaultTimeout(10000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.locator('#cal [data-act="brk-one"]').first().click(); await p.click('#sheet [data-act="brk-edit"]'); await p.locator("#b-start").waitFor(); await p.waitForTimeout(600);
    const err = () => p.evaluate(() => { const e = document.getElementById("b-err"); return e && !e.hidden ? e.textContent : ""; }), row = () => db.breaks[0].start_time + "–" + db.breaks[0].end_time;
    for (const f of ["#b-start", "#b-end"]) { const was = await p.inputValue(f); await p.fill("#b-title", "Nahar " + f); await p.fill(f, ""); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(600);
      ok(await p.locator("#overlay").isVisible() && /saatını seçin/.test(await err()), f + " empty: asked for, not saved: «" + await err() + "» " + db.breaks[0].title);
      if (await p.locator("#overlay").isHidden()) { await p.locator('#cal [data-act="brk-one"]').first().click(); await p.click('#sheet [data-act="brk-edit"]'); await p.locator("#b-start").waitFor(); await p.waitForTimeout(600); }
      else { await p.selectOption("#b-rep", "week"); ok(await p.inputValue(f) === "", f + ": still empty after the window is redrawn"); await p.selectOption("#b-rep", "none"); }
      await p.fill(f, was); }
    await p.fill("#b-title", "Nahar"); await p.fill("#b-start", "12:30"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(600); ok(/^12:30/.test(row()) && /14:00/.test(row()), "saved with the new hour: " + row());
    // «all day» on and off over an empty hour: no error, still asked for
    await p.click("#fab"); await p.click('#sheet [data-act="kind"][data-id="brk"]'); await p.locator("#b-start").waitFor(); await p.fill("#b-start", ""); await p.click('#sheet [data-act="b-all"]'); await p.click('#sheet [data-act="b-all"]'); await p.waitForTimeout(600); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(500);
    ok(db.breaks.length === 1 && /seçin/.test(await err()), "a new one is asked too: " + db.breaks.length + " " + await err());
    check(!bad.length, bad.join(" | ")); check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
