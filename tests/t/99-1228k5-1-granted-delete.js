// An agent whom an admin let change a colleague's sessions saw «Tamamilə sil» on her cancelled session in the list: two taps said
// «Qəbul silindi», and 5 seconds later the session came back with a refusal. Deleting stays with the author and admins.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const A2 = L.uuid(), ID = L.uuid(), MY = L.uuid(), now = new Date().toISOString(), db = L.seed(), b = db.appts[0];
  db.staff.push({ id: A2, name: "Tahirə", role: "agent", want: null, created_at: now, hide_stats: false });
  db.appts = [Object.assign({}, b, { id: ID, name: "Nurlananın", status: "cancel", time: "10:00", created_by: L.AGENT }), Object.assign({}, b, { id: MY, name: "Özününkü", status: "cancel", time: "14:00", created_by: A2 })];
  db.app_settings = [{ id: "edit_grants", value: { g: { [A2]: [L.AGENT] } }, updated_at: now }];
  const s = await L.open(A2, { db });
  try {
    const p = s.page; p.setDefaultTimeout(10000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(400);
    const n = (act, id) => p.locator('#main [data-act="' + act + '"][data-id="' + id + '"]').count();
    check(await n("status", ID) === 1 && await n("edit-appt", ID) === 1, "«Geri qaytar» and «Dəyiş» stay");
    check(await n("del-row", ID) === 0, "«Tamamilə sil» is offered to someone the server refuses");
    check(await n("del-row", MY) === 1, "her own session can be deleted");
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
