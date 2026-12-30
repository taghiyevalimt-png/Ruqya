// An agent has the new-break form open with Əli chosen; an admin takes the right to Əli's breaks away («Fasilələri kim dəyişə bilər»).
// Əli's button left the form but he stayed chosen: «Mütəxəssisi seçin.» for ever, though İlkin was chosen on the screen.
const { open, check, AGENT, R1, R2, seed } = require("../lib");
module.exports = async () => {
  const db = seed(); db.app_settings = []; const s = await open(AGENT, { db, rt: true });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="breaks"]'); await p.click('#main [data-act="new-break"]');
    await p.click('#sheet [data-act="b-who"][data-id="' + R1 + '"]'); await p.fill("#b-title", "Nahar"); await p.fill("#b-start", "22:00"); await p.fill("#b-end", "22:30");
    const row = { id: "brk_grants", value: { r: { [R1]: [] } }, updated_at: new Date().toISOString() }; db.app_settings.push(row); s.ctl.rt("INSERT", "app_settings", row); await p.waitForTimeout(700);
    await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(400);
    check(/icazəniz yoxdur: Əli/.test(await p.textContent("#b-err")) && !db.breaks.length, "it says whose: " + await p.textContent("#b-err")); check(await p.inputValue("#b-title") === "Nahar", "the typing stays");
    await p.click('#sheet [data-act="b-who"][data-id="' + R2 + '"]'); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(900);
    check(db.breaks.length === 1 && db.breaks[0].reader_id === R2 && db.breaks[0].title === "Nahar", "saved for İlkin: " + JSON.stringify(db.breaks));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
