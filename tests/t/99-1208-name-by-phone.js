// 08.12 (owner, queue item 10): «Имя подставляется по номеру». In a new booking, the number of a patient who has been
// before puts the name in by itself (the latest booking's name, whatever way the number is written); a name typed by
// hand is never replaced; changing the number to an unknown one takes the put-in name away; editing a booking does
// nothing of this.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), now = new Date().toISOString(), t = L.bakuToday();
  const mk = (date, time, name, phone) => db.appts.push({ id: L.uuid(), reader_id: L.R1, date, time, duration: 60, name, phone, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
  mk(L.addDays ? L.addDays(t, -20) : "2026-11-18", "10:00", "Köhnə Ad", "+994 55 717 12 34");
  mk(t, "09:00", "Nərgiz Həsənova", "055 717 12 34");
  const s = await L.open(L.OWNER, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click("#fab"); await p.locator("#f-phone").waitFor();
    const name = () => p.inputValue("#f-name");
    await p.fill("#f-phone", "0557171234"); await p.waitForTimeout(200);
    check(await name() === "Nərgiz Həsənova", "a known number (written another way): the latest name put in: " + await name());
    await p.fill("#f-phone", "0501112299"); await p.waitForTimeout(200);
    check(await name() === "", "an unknown number: the put-in name taken away: «" + await name() + "»");
    await p.fill("#f-name", "Öz Adı"); await p.fill("#f-phone", "+994557171234"); await p.waitForTimeout(200);
    check(await name() === "Öz Adı", "a name typed by hand is never replaced: " + await name());
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
    // editing a booking: nothing changes by itself
    await p.click("#cal >> text=Nərgiz Həsənova"); await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-phone").waitFor();
    await p.fill("#f-name", ""); await p.fill("#f-phone", "0557171234"); await p.waitForTimeout(200);
    check(await name() === "", "editing a booking: no name put in");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
