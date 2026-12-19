// 19.12 review (c1) of the owner's «usual service of a specialist» (rsvc):
// (1) Əli (Masaj) → İlkin (no usual service): the service and length Əli's Masaj put in go back (they stayed Masaj);
// (2) a service picked by hand is never overwritten by a later change of specialist;
// (3) «Bir sətirlə yaz»: a hand-picked service survives further typing in the line (each keystroke put Masaj back),
//     and taking the specialist out of the line gives the service back;
// (4) «Ən yaxın boş vaxtlar» with no specialist chosen searches each specialist with the length he gets on the tap —
//     a time offered for 30 min became a 2 h booking over another one.
const { open, check, OWNER, seed, uuid, R1, R2 } = require("../lib");
const CLOCK = "2026-12-19T08:00:00Z";   // 12:00 Baku, Saturday
module.exports = async () => {
  const now = new Date().toISOString();
  let db = seed();
  db.app_settings = [{ id: "presets", value: { price: null, svc: { Masaj: [60, null] }, reader: {}, rsvc: { [R1]: "Masaj" } }, updated_at: now }];
  let s = await open(OWNER, { db, clock: CLOCK, viewport: { width: 360, height: 740 } });
  const drop = async (p) => { await p.click('[data-act="close"]').catch(() => {}); await p.waitForTimeout(300); if (await p.locator('[data-act="draft-drop"]').count()) await p.click('[data-act="draft-drop"]'); await p.waitForTimeout(200); };
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(2000);
    const svc = () => p.evaluate(() => { const e = document.querySelector('input[name="f-service"]:checked'); return e ? e.value : ""; });
    const dur = () => p.inputValue("#f-dur");
    // (1)
    await p.click("#fab"); await p.locator("#f-reader").waitFor();
    await p.selectOption("#f-reader", R1); await p.waitForTimeout(150);
    check(await svc() === "Masaj" && await dur() === "60", "Əli → Masaj 1 h: " + await svc() + " " + await dur());
    await p.selectOption("#f-reader", R2); await p.waitForTimeout(150);
    check(await svc() === "Ruqya" && await dur() === "90", "(1) İlkin (no usual service) → back to Ruqya 1 h 30: " + await svc() + " " + await dur());
    await p.selectOption("#f-reader", R1); await p.waitForTimeout(150);
    check(await svc() === "Masaj", "Əli again → Masaj");
    await drop(p);
    // (2)
    await p.click("#fab"); await p.locator("#f-reader").waitFor();
    await p.click('label:has(input[name="f-service"][value="Hicama"])'); await p.waitForTimeout(150);
    await p.selectOption("#f-reader", R1); await p.waitForTimeout(150);
    check(await svc() === "Hicama", "(2) Hicama picked by hand stays when Əli is chosen: " + await svc());
    await p.selectOption("#f-reader", R2); await p.waitForTimeout(150);
    check(await svc() === "Hicama", "(2) …and when İlkin is chosen: " + await svc());
    await drop(p);
    // (3)
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    await p.fill("#f-line", "Aysel 050 111 22 33 sabah 14:00 Əli"); await p.waitForTimeout(150);
    check(await svc() === "Masaj", "line with Əli → Masaj: " + await svc());
    await p.fill("#f-line", "Aysel 050 111 22 33 sabah 14:00"); await p.waitForTimeout(150);
    check(await svc() === "Ruqya", "(3) Əli taken out of the line → Ruqya again: " + await svc());
    await p.fill("#f-line", "Aysel 050 111 22 33 sabah 14:00 Əli"); await p.waitForTimeout(150);
    await p.click("#f-sum").catch(() => {});
    await p.click('label:has(input[name="f-service"][value="Kombo"])'); await p.waitForTimeout(150);
    await p.fill("#f-line", "Aysel 050 111 22 34 sabah 14:00 Əli"); await p.waitForTimeout(150);
    check(await svc() === "Kombo", "(3) Kombo picked by hand survives typing in the line: " + await svc());
    await drop(p);
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }

  // (4) only Əli in the list; his own length is 2 h; he has a booking 13:30–14:00 today; the form's length set by hand to 30 min
  db = seed();
  db.readers.forEach((r) => { if (r.id === R2) r.archived = true; });
  db.appts = db.appts.filter((a) => a.reader_id !== R1 || a.date !== "2026-12-19");
  db.appts.push({ id: uuid(), reader_id: R1, date: "2026-12-19", time: "13:30", duration: 30, name: "Dolu Vaxt", phone: "050 222 33 44", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: now, updated_at: now });
  db.app_settings = [{ id: "presets", value: { price: null, svc: {}, reader: { [R1]: [120, null] } }, updated_at: now }];
  s = await open(OWNER, { db, clock: CLOCK, viewport: { width: 360, height: 740 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(2000);
    await p.click("#fab"); await p.locator("#f-reader").waitFor();
    await p.evaluate(() => { const r = document.getElementById("f-reader"); if (r.value) { r.value = ""; } });
    await p.selectOption("#f-dur", "30"); await p.waitForTimeout(100);
    await p.click('[data-act="free-find"]'); await p.waitForTimeout(300);
    const chips = await p.$$eval('#f-free [data-act="free-pick"]', (b) => b.map((x) => [x.dataset.d, x.dataset.t]));
    const m = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
    const bad = chips.filter(([d, t]) => d === "2026-12-19" && m(t) < 14 * 60 && m(t) + 120 > 13 * 60 + 30);
    check(chips.length > 0 && !bad.length, "(4) no time offered that a 2 h booking of Əli would put over 13:30: " + JSON.stringify(chips));
    if (chips.length) { await p.click('#f-free [data-act="free-pick"]'); await p.waitForTimeout(150);
      check(await p.inputValue("#f-dur") === "120", "the tap puts in Əli's 2 h: " + await p.inputValue("#f-dur")); }
    await drop(p);
    check(!s.errors.length, "no page errors (4): " + s.errors.join("; "));
  } finally { await s.close(); }
};
