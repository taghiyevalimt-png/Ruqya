// A new person says «Mütəxəssis» and saves without choosing whose column is his: the first specialist of the list was taken silently, and
// the admin saw a request in that specialist's name (approved, he would see somebody else's patients). Now he has to choose.
const { open, check, seed, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), N = uuid(); db.staff.push({ id: N, name: "", role: null, want: null, created_at: new Date().toISOString(), hide_stats: false });
  const s = await open(N, { db }), me = () => db.staff.find((x) => x.id === N);
  try {
    const p = s.page; await p.locator('#sheet [data-act="me-role"][data-id="specialist"]').waitFor({ timeout: 15000 });
    await p.click('#sheet [data-act="me-role"][data-id="specialist"]'); await p.locator("#m-reader").waitFor();
    await p.click('#sheet [data-act="save-me"]'); await p.waitForTimeout(700);
    check(!me().name && !me().want, "nothing chosen — nothing asked for: " + JSON.stringify(me()));
    check(/Mütəxəssisi seçin/.test(await p.textContent("#m-err")), "it says what to do");
    await p.selectOption("#m-reader", "İlkin"); await p.click('#sheet [data-act="save-me"]'); await p.waitForTimeout(700);
    check(me().name === "İlkin" && me().want === "specialist" && !me().role, "the chosen one is asked for: " + JSON.stringify(me()));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
