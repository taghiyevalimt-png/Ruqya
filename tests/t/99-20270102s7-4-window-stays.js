// 02.01.2027: (1) «Pasiyentin məlumatını sil» on a weak line: its answer closed the window opened meanwhile — a break being typed was lost.
// (2) the room made under the last field while the keyboard was open stayed after it: an empty strip at the end of the booking form.
const { open, check, seed, OWNER } = require("../lib");
module.exports = async () => {
  const db = seed(), day = "2027-01-20"; Object.assign(db.appts[0], { date: day, time: "20:00" });
  const s = await open(OWNER, { db, clock: day + "T05:10:00Z", viewport: { width: 390, height: 760 } });
  try {
    const p = s.page, bad = []; p.setDefaultTimeout(20000); await p.locator("#cal .ev").first().waitFor(); await p.waitForTimeout(800);
    await p.click("#fab"); await p.waitForTimeout(1100); await p.evaluate(() => { document.getElementById("sheet").scrollTop = 9999; });
    const h = () => p.evaluate(() => document.getElementById("sheet").scrollHeight), h0 = await h();
    await p.focus("#f-time"); await p.setViewportSize({ width: 390, height: 330 }); await p.waitForTimeout(800); check((await h()) > h0 + 20, "room is made above the keyboard");
    await p.evaluate(() => document.activeElement.blur()); await p.setViewportSize({ width: 390, height: 760 }); await p.waitForTimeout(900); const h1 = await h(); if (Math.abs(h1 - h0) > 4) bad.push("the form stayed " + (h1 - h0) + " px longer");
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(900);
    let go; const gate = new Promise((r) => (go = r)); await p.route("**/rpc/ruqya_anonymize", async (r) => { await gate; await r.fulfill({ status: 200, contentType: "application/json", body: "1" }).catch(() => {}); });
    await p.click('#tabs [data-tab="patients"]'); await p.click('#plist [data-act="patient"]'); const a = p.locator('#sheet [data-act="anon"]'); await a.waitFor(); await p.waitForTimeout(900); await a.click(); await p.waitForTimeout(800); await a.click();
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(900); await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.click('[data-act="new-break"]'); await p.locator("#b-title").waitFor(); await p.waitForTimeout(700); await p.fill("#b-title", "Uzun nahar");
    go(); await p.waitForFunction(() => /silindi/.test((document.getElementById("toast") || {}).textContent || ""), null, { timeout: 15000 }); await p.waitForTimeout(400);
    if (!(await p.evaluate(() => !document.getElementById("overlay").hidden && (document.getElementById("b-title") || {}).value === "Uzun nahar"))) bad.push("the break being typed was closed");
    check(!bad.length, bad.join("; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
