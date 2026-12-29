// Weak line: «Ləğv et» is still on its way when «Geri al» is tapped. Both requests went out side by side; when the first
// came later than the second the booking stayed cancelled. The same with a tick put on and taken back. Now one after the other.
const L = require("../lib"), { check } = L; const SB = "https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed() });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const a = s.db.appts[0], id = a.id; let slow = true;
    await s.context.route(SB + "/rest/v1/appts*", async (r) => { if (r.request().method() === "PATCH" && slow) { slow = false; await new Promise((z) => setTimeout(z, 3000)); } return r.fallback(); });
    await p.click('#cal .ev[data-id="' + id + '"]'); await p.waitForTimeout(400);
    await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(500);
    await p.click('#undo [data-act="undo"]'); await p.waitForTimeout(5000);
    check(s.db.appts.find((x) => x.id === id).status === "wait", "«Geri al» stands on the server: " + s.db.appts.find((x) => x.id === id).status);
    check(await p.locator('#cal .ev[data-id="' + id + '"]').count() === 1, "and on the screen");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
