// An employee's window: a save that did not reach the server opens it again. Taking the change back there (the old name, the tick off) and
// saving at once wrote the refused values: «not touched» was compared with the copy the failed save had left on the phone.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), s = await L.open(L.OWNER, { db });
  try {
    const p = s.page, me = () => db.staff.find((x) => x.id === L.AGENT), was = me().name; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="edit-staff"][data-id="' + L.AGENT + '"]');
    await p.fill("#s-name", "Səhv Ad"); await p.check("#s-hide"); s.ctl.failWrite = "net"; await p.click('[data-act="save-staff"]'); await p.waitForTimeout(900);
    check(await p.locator("#s-name").inputValue() === "Səhv Ad" && await p.locator("#s-hide").isChecked(), "the window is open again as typed");
    check(me().name === was, "the first save did not reach the server");
    await p.fill("#s-name", was); await p.uncheck("#s-hide"); await p.click('[data-act="save-staff"]'); await p.waitForTimeout(1500);
    check(me().name === was, "the name taken back is written: " + me().name); check(!me().hide_stats, "hidden from the statistics although the tick was taken off");
  } finally { await s.close(); }
};
