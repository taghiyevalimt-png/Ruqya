// Two admins and one employee's window: it was open here while another admin renamed the person and hid him from the statistics;
// saving another choice here wrote the old name and the old tick back. Only what was touched here is changed.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.app_settings = [{ id: "reg_hide", value: { ids: [] } }];
  const s = await L.open(L.OWNER, { db, rt: true });
  try {
    const p = s.page, me = () => db.staff.find((x) => x.id === L.AGENT); p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="edit-staff"][data-id="' + L.AGENT + '"]'); await p.locator("#s-reghide").waitFor();
    Object.assign(me(), { name: "Nurlana Yeni", hide_stats: true }); s.ctl.rt("UPDATE", "staff", me(), { id: L.AGENT }); await p.waitForTimeout(2500);
    await p.click('[data-act="st-role"][data-id="admin"]'); await p.click('[data-act="save-staff"]'); await p.waitForTimeout(1500);
    check(me().role === "admin", "the choice made here is saved: " + me().role);
    check(me().name === "Nurlana Yeni", "the other admin's rename is undone: " + me().name); check(me().hide_stats === true, "«Statistikada göstərmə» of the other admin is undone");
    // what is typed here still wins
    await p.click('[data-act="edit-staff"][data-id="' + L.AGENT + '"]'); await p.fill("#s-name", "Nurlana Üç"); await p.uncheck("#s-hide"); await p.click('[data-act="save-staff"]'); await p.waitForTimeout(1500);
    check(me().name === "Nurlana Üç" && me().hide_stats === false, "own changes: " + JSON.stringify(me()));
    // a failed save opens the window again; the second try saves what was typed
    await p.click('[data-act="edit-staff"][data-id="' + L.AGENT + '"]'); await p.fill("#s-name", "Nurlana Dörd"); s.ctl.offline = true; await p.click('[data-act="save-staff"]'); await p.waitForTimeout(1500);
    check(await p.locator("#s-name").inputValue() === "Nurlana Dörd", "typed name kept"); s.ctl.offline = false; await p.waitForTimeout(13000); await p.click('[data-act="save-staff"]'); await p.waitForTimeout(1500);
    check(me().name === "Nurlana Dörd", "the second try: " + me().name);
  } finally { await s.close(); }
};
