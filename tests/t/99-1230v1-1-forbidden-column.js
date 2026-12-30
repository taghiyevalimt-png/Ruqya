// 30.12: an agent looks at two specialists (Ali, Vəli on the calendar) and may not change Ali's breaks. A booking window opened for Ali, then
// «Fasilə»: Vəli was already pressed in the form, and the break meant for Ali closed Vəli's time.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), rs = db.readers.filter((r) => !r.archived), [A, V] = rs;
  while (db.readers.filter((r) => !r.archived).length < 3) db.readers.push(Object.assign({}, A, { id: L.uuid(), name: "Üçüncü" }));
  db.breaks = []; db.app_settings = [{ id: "brk_grants", value: { r: { [A.id]: [] } }, updated_at: new Date().toISOString() }];
  const s = await L.open(L.AGENT, { db, init: [(x) => { try { localStorage.setItem("ruqya.sel", JSON.stringify(x)); } catch (e) {} }, [A.id, V.id]] });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    const go = async (rid) => { await p.click("#fab"); await p.locator("#f-name").waitFor(); await p.selectOption("#f-reader", rid);
      await p.click('#sheet [data-act="kind"][data-id="brk"]'); await p.locator("#b-title").waitFor();
      return p.evaluate(() => [...document.querySelectorAll('#sheet [data-act="b-who"][aria-pressed="true"]')].map((x) => x.dataset.id).join()); };
    const a = await go(A.id); check(a === "", "nobody else is chosen instead of him: " + a);
    await p.fill("#b-title", "Yemək"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(500);
    check(/Mütəxəssisi seçin/.test(await p.textContent("#b-err")) && !db.breaks.length, "a specialist must be chosen: " + JSON.stringify(db.breaks));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
    const v = await go(V.id); check(v === V.id, "an allowed one is chosen as before: " + v);
    check(!s.errors.length, s.errors.join(" | "));
  } finally { await s.close(); }
};
