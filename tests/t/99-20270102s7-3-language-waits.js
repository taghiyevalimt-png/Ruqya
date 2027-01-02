// 02.01.2027: the language changed on a weak line: the page loads again when the server answers, up to 8 s later — a break being typed by then
// was wiped, a change just sent was cut off. It waits until the window is closed and nothing is on its way.
const { open, check, seed, OWNER } = require("../lib");
module.exports = async () => {
  const db = seed(), day = "2027-01-20"; Object.assign(db.appts[0], { date: day, time: "20:00" });
  const s = await open(OWNER, { db, clock: day + "T05:10:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(20000); await p.locator("#cal .ev").first().waitFor(); await p.waitForTimeout(800);
    let go; const gate = new Promise((r) => (go = r)); await p.context().route("**/version.txt*", async (r) => { await gate; await r.fulfill({ status: 200, body: "x" }).catch(() => {}); });
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(800); await p.click('[data-act="set-sec"][data-id="view"]'); await p.locator('[data-act="lang"][data-id="ru"]').waitFor();
    await p.evaluate(() => { window.same = 1; }); await p.click('[data-act="lang"][data-id="ru"]');
    await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.click('[data-act="new-break"]'); await p.locator("#b-title").waitFor(); await p.waitForTimeout(700); await p.fill("#b-title", "Uzun nahar");
    go(); await p.waitForTimeout(2500);
    check(await p.evaluate(() => !!window.same && !!document.getElementById("b-title") && document.getElementById("b-title").value === "Uzun nahar"), "the page loaded again over a break being typed");
    await p.click('#sheet [data-act="close"]'); await p.waitForFunction(() => !window.same && document.documentElement.lang === "ru", null, { timeout: 15000 });
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
