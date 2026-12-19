// owner 19.12: «Rühan seçiləndə xidmət özü Masaj olsun — funksiya olsun ki, dəyişə bilim». Ayarlar → «Yeni qəbul:
// müddət və xidmət» now has a section «Mütəxəssis seçiləndə: xidmət»: a service per specialist, kept in the
// app_settings row «presets» under rsvc. In a NEW booking choosing that specialist selects the service (and its usual
// length, unless the specialist has his own length); it stays editable. Editing an old booking never changes it.
const { open, check, OWNER, AGENT, seed, R1, R2 } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString();
  db.app_settings = [{ id: "presets", value: { price: null, svc: { Masaj: [60, null] }, reader: { [R2]: [120, null] } }, updated_at: now }];
  let s = await open(OWNER, { db, clock: "2026-12-19T08:00:00Z", viewport: { width: 360, height: 740 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(2000);
    // the admin sets: Əli → Masaj, İlkin → Hicama
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="spec"]').catch(() => {});
    await p.click('[data-act="presets"]'); await p.locator('[data-act="ps-save"]').waitFor();
    check(/Mütəxəssis seçiləndə: xidmət/.test(await p.textContent("#sheet")), "the window has the new section");
    check(await p.inputValue(`[data-rsvc="${R1}"]`) === "", "nothing chosen yet");
    await p.selectOption(`[data-rsvc="${R1}"]`, "Masaj");
    await p.selectOption(`[data-rsvc="${R2}"]`, "Hicama");
    await p.click('[data-act="ps-save"]'); await p.waitForTimeout(800);
    const val = (s.db.app_settings.find((x) => x.id === "presets") || {}).value || {};
    check(val.rsvc && val.rsvc[R1] === "Masaj" && val.rsvc[R2] === "Hicama", "saved in the presets row: " + JSON.stringify(val.rsvc));
    check(JSON.stringify(val.svc.Masaj) === "[60,null]" && JSON.stringify(val.reader[R2]) === "[120,null]", "lengths kept: " + JSON.stringify(val));

    // a new booking: Əli → Masaj, 1 hour (Masaj's length); still editable
    await p.click('#tabs [data-tab="day"]'); await p.click("#fab"); await p.locator("#f-reader").waitFor();
    const svc = () => p.evaluate(() => { const e = document.querySelector('input[name="f-service"]:checked'); return e ? e.value : ""; });
    check(await svc() === "Ruqya", "a new booking starts with Ruqya");
    await p.selectOption("#f-reader", R1); await p.waitForTimeout(150);
    check(await svc() === "Masaj" && await p.inputValue("#f-dur") === "60", "Əli → Masaj, 1 hour: " + await svc() + " " + await p.inputValue("#f-dur"));
    await p.click('label:has(input[name="f-service"][value="Kombo"])'); await p.waitForTimeout(150);
    check(await svc() === "Kombo", "the service can still be changed by hand");
    // 19.12 (review c1): a service picked by hand is kept when the specialist changes — a fresh window for İlkin
    await p.selectOption("#f-reader", R2); await p.waitForTimeout(150);
    check(await svc() === "Kombo", "the hand-picked service stays: " + await svc());
    await p.click('[data-act="close"]'); await p.waitForTimeout(300);
    if (await p.locator('[data-act="draft-drop"]').count()) await p.click('[data-act="draft-drop"]');
    await p.click("#fab"); await p.locator("#f-reader").waitFor();
    // İlkin → Hicama, but his own length (2 h) wins over Hicama's
    await p.selectOption("#f-reader", R2); await p.waitForTimeout(150);
    check(await svc() === "Hicama" && await p.inputValue("#f-dur") === "120", "İlkin → Hicama, his own 2 h: " + await svc() + " " + await p.inputValue("#f-dur"));
    await p.click('[data-act="close"]'); await p.waitForTimeout(300);
    if (await p.locator('[data-act="draft-drop"]').count()) await p.click('[data-act="draft-drop"]');
    check(!s.errors.length, "no page errors (admin): " + s.errors.join("; "));
  } finally { await s.close(); }

  // an agent's phone uses the same setting; editing an existing booking does not change its service
  s = await open(AGENT, { db, clock: "2026-12-19T08:00:00Z", viewport: { width: 360, height: 740 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(2000);
    await p.click("#fab"); await p.locator("#f-reader").waitFor();
    await p.selectOption("#f-reader", R1); await p.waitForTimeout(150);
    const v = await p.evaluate(() => { const e = document.querySelector('input[name="f-service"]:checked'); return e ? e.value : ""; });
    check(v === "Masaj", "agent: Əli → Masaj too: " + v);
    await p.click('[data-act="close"]'); await p.waitForTimeout(300);
    if (await p.locator('[data-act="draft-drop"]').count()) await p.click('[data-act="draft-drop"]');
    check(!s.errors.length, "no page errors (agent): " + s.errors.join("; "));
  } finally { await s.close(); }
};
