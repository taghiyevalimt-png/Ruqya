// 30.12: (1) İlkin has his own length (2 h); tapped by mistake and changed to Əli (no setting) — Əli's booking kept İlkin's 2 h (in the
// form, in the one-line entry, in the window opened from İlkin's column). It goes back; a length chosen by hand stays.
// (2) «Yeni qəbul: müddət və xidmət» → Ruqya: a new booking opens with Ruqya chosen but always had 1 h 30 min.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const ruq of [null, 60]) {
    const db = L.seed(); db.appts = [];
    db.app_settings = [{ id: "presets", value: { price: null, svc: Object.assign({ Masaj: [45, null] }, ruq ? { Ruqya: [ruq, null] } : {}), reader: { [L.R2]: [120, null] }, rsvc: {}, limit: {} }, updated_at: new Date().toISOString() }];
    const base = String(ruq || 90), s = await L.open(L.AGENT, { db, clock: "2026-12-30T06:00:00Z" });
    try {
      const p = s.page; p.setDefaultTimeout(8000); const run = (t) => p.clock.runFor(t);
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await run(2500);
      const dur = () => p.inputValue("#f-dur"), pick = async (r) => { await p.selectOption("#f-reader", r); await run(100); };
      const shut = async () => { await p.click('#sheet [data-act="close"]'); await run(800); while (await p.locator('[data-act="draft-drop"]').count()) { await p.locator('[data-act="draft-drop"]').first().click(); await run(300); } };
      const fab = async () => { await p.click("#fab"); await run(800); await p.locator("#f-reader").waitFor(); };
      await fab(); check(await dur() === base, "a new booking opens with Ruqya's length " + base + ": " + await dur());
      await pick(L.R2); check(await dur() === "120", "İlkin: 2 h: " + await dur());
      await pick(L.R1); check(await dur() === base, "changed to Əli: " + base + ", not İlkin's: " + await dur());
      await pick(L.R2); await p.click('label:has(input[name="f-service"][value="Masaj"])'); await run(100); await pick(L.R1);
      check(await dur() === "45", "Masaj's length stays: " + await dur());
      await pick(L.R2); await p.selectOption("#f-dur", "150"); await pick(L.R1); check(await dur() === "150", "a length chosen by hand stays: " + await dur());
      await shut(); await fab();
      await p.fill("#f-line", "Aysel İlkin"); await run(100); check(await dur() === "120", "the line: İlkin: " + await dur());
      await p.fill("#f-line", "Aysel Əli"); await run(100); check(await dur() === base && await p.inputValue("#f-reader") === L.R1, "the line corrected to Əli: " + await dur());
      await shut();
      await p.click('[data-act="free"]'); await run(500); await p.click('[data-act="free-go"][data-id="' + L.R2 + '"]'); await run(800);
      check(await dur() === "120", "opened for İlkin: " + await dur());
      await p.click('[data-act="f-more"]'); await pick(L.R1); check(await dur() === base, "opened for İlkin, changed to Əli: " + await dur());
      check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
};
