// 2026-11-17 requests: cancelled list + black blocks + stats column, place field, column tap, phone text (product edit: Kassa removed 07.12).
const { open, check, AGENT, R1, R2, uuid, bakuToday } = require("../lib");
async function ready(p) { await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 }); await p.waitForTimeout(3200); }
module.exports = async () => {
  const s = await open(AGENT);
  try {
    const p = s.page; await ready(p);
    // 1. cancel instead of delete
    await p.click("#cal >> text=Test Pasiyent");
    await p.click('[data-act="cancel-appt"]');
    check(s.db.appts[0].status === "wait", "first press only asks");
    await p.waitForTimeout(700);
    await p.click('[data-act="cancel-appt"]');
    await p.waitForTimeout(900);
    check(s.db.appts.length === 1 && s.db.appts[0].status === "cancel", "booking kept as cancelled, not deleted");
    /* 09.12 (owner, kept on the return to 06.12): the calendar shows no cancelled sessions */ check(!(await p.$("#cal .ev.cancel")) && !/Test Pasiyent/.test(await p.textContent("#cal")), "a cancelled booking leaves the calendar");
    // another patient can take that time
    await p.click("#fab"); await p.waitForSelector("#f-reader");
    await p.selectOption("#f-reader", R1);
    check((await p.inputValue("#f-dur")) === "90", "1 h 30 min by default");
    await p.fill("#f-time", "10:00"); await p.fill("#f-name", "Yeni"); await p.fill("#f-phone", "yalnız WhatsApp +7 912 345 67 89");
    check(await p.isChecked('input[name="f-place"][value="ofis"]'), "Ofis chosen by default");
    await p.click('label.segb:has(input[value="onlayn"])');
    await p.click('[data-act="save-appt"]'); await p.waitForTimeout(900);
    const nw = s.db.appts.find((a) => a.name === "Yeni");
    check(nw && nw.time === "10:00" && nw.place === "onlayn" && nw.phone === "yalnız WhatsApp +7 912 345 67 89", "same slot booked, place and free-text phone saved: " + JSON.stringify(nw));
    // cancelled list in Pasiyentlər
    await p.click('#tabs [data-tab="patients"]');
    await p.click('[data-act="p-sec"][data-id="cancel"]');
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30))));   // 18.12 (c10): a section tap redraws in the frame after the tap
    check(/Test Pasiyent/.test(await p.textContent("#plist")), "cancelled patient listed under Ləğv olunanlar");
    check(!/Yeni/.test(await p.textContent("#plist")), "active booking not in the cancelled list");
    // statistics: «Ləğv» column, not counted as written
    await p.click('#tabs [data-tab="stats"]');
    await p.click('#top [data-act="st-sec"][data-id="day"]').catch(() => {});
    const st = await p.textContent("#main");
    check(/Ləğv/.test(st), "Ləğv column in statistics");
    // 5. tap on İlkin's column
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
    const col = await p.$('#cal .col[data-id="' + R2 + '"]');
    const bx = await col.boundingBox();
    await col.scrollIntoViewIfNeeded(); await p.evaluate(() => { const c = document.getElementById("cal"); c.scrollTop = 400; }); const b2 = await col.boundingBox(); await p.mouse.click(b2.x + b2.width / 2, Math.max(b2.y, 0) + 420);
    await p.waitForSelector("#f-sum");   /* 09.12 21:05 (owner): a tap on the calendar opens the short form */
    check((await p.inputValue("#f-reader")) === R2 && /İlkin/.test(await p.textContent("#f-sum")), "tapped specialist is chosen (in the one-line summary)");
    check((await p.inputValue("#f-dur")) === "90", "1 h 30 min after a tap too");
    await p.click('[data-act="close"]'); await p.click('[data-act="draft-drop"]').catch(() => {});
    // 4. (product sale) — Kassa removed by the owner 07.12
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
