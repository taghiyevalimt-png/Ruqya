// 28.12 (check after the update): every other way a booking or a reserve is written or changed with the new rule of numbers.
//  A) short form (a tap on the calendar): «N» refused, then the warnings in their order (the number written already), a second
//     tap saves; B) «Yeni qəbul» from the card of an old patient with «N»; C) a draft with «N» kept by the older version;
//  D) an old booking with «N»: name, note, cancel, back again; a real number → «N» refused; E) an old reserve with «K»: moved,
//     made longer, dropped and put back; run out — gets its number and becomes a booking. The server refuses nothing here.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const now = +new Date(t + "T06:00:00Z"), iso = (ms) => new Date(ms).toISOString();
  const db = L.seed(), b = Object.assign({}, db.appts[0], { created_by: L.AGENT, status: "wait", duration: 60, note: "" }); db.appts.length = 0;
  const mk = (o) => { const a = Object.assign({}, b, { id: L.uuid() }, o); db.appts.push(a); return a.id; };
  const old = mk({ name: "Köhnə", phone: "N", date: day(1), time: "09:00" }), real = mk({ name: "Əsl", phone: "050 234 56 71", date: day(1), time: "11:00" });
  const h1 = mk({ name: "Rezerv K", phone: "K", date: day(8), time: "09:00", status: "hold", hold_until: iso(now + 2 * 864e5) });
  const h2 = mk({ name: "Bitmiş K", phone: "K", date: day(6), time: "13:00", status: "hold", hold_until: iso(now - 864e5) });
  const s = await L.open(L.AGENT, { db, clock: t + "T06:00:00Z" }), row = (id) => s.db.appts.find((a) => a.id === id), by = (n) => s.db.appts.find((a) => a.name === n);
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    const err = () => p.evaluate(() => { const e = document.getElementById("f-err"); return e && !e.hidden ? e.textContent : ""; }), fake = /əsl nömrəyə oxşamır/;
    const save = async () => { await p.waitForTimeout(700); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(500); };
    const shut = async () => { await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c && !document.getElementById("overlay").hidden) c.click(); }); await p.waitForTimeout(400); };
    const tab = async (sec) => { await shut(); await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="' + sec + '"]'); await p.waitForTimeout(400); };
    const view = async (id, d) => { await shut(); await p.click('#tabs [data-tab="day"]'); await L.goDay(p, d); await p.waitForTimeout(400); await p.locator('[data-act="view-appt"][data-id="' + id + '"]').first().click(); await p.waitForTimeout(400); };
    const edit = async () => { await p.locator('#sheet [data-act="edit-appt"]').first().click(); await p.locator("#f-phone").waitFor(); await p.waitForTimeout(300); };
    // A
    await L.goDay(p, day(2)); await p.waitForTimeout(500);
    await p.locator('[data-act="newat"][data-id="' + L.R1 + '"]').first().click({ position: { x: 20, y: 300 } }); await p.locator("#f-phone").waitFor();
    check(await p.locator("#f-sum").count() === 1, "A: the short form");
    await p.fill("#f-name", "Qısa"); await p.fill("#f-phone", "678"); await save(); check(fake.test(await err()), "A: refused: " + await err());
    check(!/Yenə də/.test(await p.textContent('#sheet [data-act="save-appt"]')), "A: no «save anyway» for a refused number");
    await p.fill("#f-phone", "0502345671"); await save(); check(/artıq qəbul var/.test(await err()), "A: the number written already is asked about: " + await err());
    await p.fill("#f-phone", "N"); await save(); check(fake.test(await err()), "A: a second tap never passes «N»"); check(!by("Qısa"), "A: not saved yet");
    await p.fill("#f-phone", "0502345671"); await save(); if (await err()) await save(); check(by("Qısa") && by("Qısa").phone === "0502345671", "A: the second tap saves: " + await err());
    // B
    await tab("all"); await p.locator('[data-act="patient"]', { hasText: "Köhnə" }).first().click(); await p.waitForTimeout(400);
    await p.locator('#sheet [data-act="repeat"]').first().click(); await p.locator("#f-phone").waitFor(); check(await p.inputValue("#f-phone") === "N", "B: the old number is in the field");
    await p.selectOption("#f-reader", L.R1); await p.fill("#f-date", day(3)); await p.fill("#f-time", "15:00"); await save(); check(fake.test(await err()), "B: refused: " + await err());
    await p.fill("#f-phone", "055 345 67 81"); await save(); check(s.db.appts.some((a) => a.name === "Köhnə" && a.phone === "055 345 67 81"), "B: saved with a number: " + await err());
    // C
    await p.evaluate(([u, r, d]) => localStorage.setItem("ruqya.draft.v1", JSON.stringify([{ k: "k1", u, t: Date.now(), id: null, orig: null, nid: null, w: 0, v: { place: "ofis", service: "Ruqya", readerId: r, dur: "60", date: d, time: "18:00", name: "Qaralama", phone: "N", note: "qeyd", hold: "" } }])), [L.AGENT, L.R1, day(3)]);
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300); await p.locator('[data-act="draft-open"]').first().click(); await p.locator("#f-phone").waitFor(); await p.waitForTimeout(400);
    check(await p.inputValue("#f-phone") === "N" && await p.inputValue("#f-note") === "qeyd", "C: the draft is back"); await save(); check(fake.test(await err()), "C: refused: " + await err());
    await shut(); check(await p.locator('[data-act="draft-open"]').count() === 1, "C: closed — still a draft"); await p.locator('[data-act="draft-open"]').first().click(); await p.locator("#f-phone").waitFor(); await p.waitForTimeout(400);
    await p.fill("#f-phone", "055 345 67 82"); await save(); check(by("Qaralama") && by("Qaralama").note === "qeyd", "C: saved: " + await err());
    // D
    await view(old, day(1)); await edit(); await p.fill("#f-name", "Köhnə Ad"); await p.fill("#f-note", "zəng"); await save();
    check(row(old).name === "Köhnə Ad" && row(old).note === "zəng" && row(old).phone === "N", "D: name and note: " + await err());
    await view(old, day(1)); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(500); check(row(old).status === "cancel", "D: cancelled");
    await p.click('[data-act="undo"]'); await p.waitForTimeout(600); check(row(old).status === "wait", "D: «Geri al» brings it back");
    await view(old, day(1)); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(700); await p.click('#sheet [data-act="cancel-appt"]'); await p.waitForTimeout(500);
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(400); await p.locator('[data-act="status"][data-id="' + old + '"]').first().click(); await p.waitForTimeout(700);
    check(row(old).status === "wait" && row(old).phone === "N", "D: «Geri qaytar»: " + row(old).status);
    await view(real, day(1)); await edit(); await p.fill("#f-phone", "N"); await save(); check(fake.test(await err()) && row(real).phone === "050 234 56 71", "D: a real number is not changed to «N»"); await p.fill("#f-phone", "050 234 56 71"); await save();
    // E
    await tab("hold"); await p.locator('[data-act="view-appt"][data-id="' + h1 + '"]').first().click(); await p.waitForTimeout(400);
    const u0 = row(h1).hold_until; await p.click('#sheet [data-act="hold-more"]'); await p.waitForTimeout(500); check(Date.parse(row(h1).hold_until) > Date.parse(u0), "E: made longer");
    await edit(); await p.fill("#f-date", day(9)); await p.fill("#f-time", "10:00"); await save(); check(row(h1).date === day(9) && row(h1).phone === "K", "E: moved: " + await err());
    await tab("hold"); await p.locator('[data-act="view-appt"][data-id="' + h1 + '"]').first().click(); await p.waitForTimeout(400); await p.click('#sheet [data-act="hold-drop"]'); await p.waitForTimeout(500); check(Date.parse(row(h1).hold_until) <= now + 36e5, "E: dropped");
    await p.click('[data-act="undo"]'); await p.waitForTimeout(600); check(Date.parse(row(h1).hold_until) > now + 36e5, "E: put back");
    await tab("hold"); await p.locator('[data-act="view-appt"][data-id="' + h2 + '"]').first().click(); await p.waitForTimeout(400); await edit(); await p.fill("#f-phone", "055 345 67 83"); await save(); check(row(h2).phone === "055 345 67 83", "E: a run-out reserve gets its number: " + await err());
    await tab("hold"); await p.locator('[data-act="hold-ok"][data-id="' + h2 + '"]').first().click(); await p.waitForTimeout(600); check(row(h2).status === "wait", "E: and becomes a booking");
    check(!(s.ctl.refused || []).length, "the server refused: " + (s.ctl.refused || []).join(" ; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
