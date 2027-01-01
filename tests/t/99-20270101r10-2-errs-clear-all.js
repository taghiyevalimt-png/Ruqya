// «Bütün telefonların xətaları» shows the newest 50. «Hamısını sil» deleted those 50 and said «Xəta yoxdur.» while the older ones stayed in the
// database. Now all that were there when the list was read go; one that came since (not seen yet) stays and is shown.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  const db = seed(), t0 = Date.now() - 864e5;
  for (let i = 1; i <= 120; i++) db.app_errors.push({ id: i, at: new Date(t0 + i * 1000).toISOString(), uid: OWNER, v: "1", m: "köhnə xəta " + i, s: "", tab: "day", ua: "x" });
  const s = await open(OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="acc"]'); await p.click('#main [data-act="errs-all"]');
    await p.locator(".errs-all").waitFor(); check(await p.locator(".errs-all .visit").count() === 50, "the newest 50 are shown");
    db.app_errors.push({ id: 200, at: new Date().toISOString(), uid: OWNER, v: "1", m: "yeni xəta", s: "", tab: "day", ua: "x" });   // another phone, a moment ago
    await p.click('#main [data-act="errs-all-clear"]'); await p.waitForTimeout(1500);
    const left = db.app_errors.map((x) => x.m);
    check(left.length === 1 && left[0] === "yeni xəta", "every old one is deleted, the new one is not: " + left.length + " " + left[0]);
    check(/yeni xəta/.test(await p.locator(".errs-all").textContent()), "and the new one is shown");
    await p.click('#main [data-act="errs-all-clear"]'); await p.waitForTimeout(1500);
    check(!db.app_errors.length && !(await p.locator(".errs-all").count()), "then nothing is left");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
