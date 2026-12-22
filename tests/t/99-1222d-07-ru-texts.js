// 22.12: Russian texts naming buttons that are called otherwise («Ləğv», «Подтверждение»), the role «admin» in the journal, the name of the specialists' bar.
const { open, check, OWNER, AGENT, seed } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString(); db.appts[0].time = "22:00"; db.appts[0].duration = 60; db.appts[0].date = require("../lib").bakuToday(1);
  db.audit_log = [{ id: 5, at: now, uid: OWNER, tbl: "staff", op: "UPDATE", row_id: AGENT, old: { role: "agent", name: "N" }, new: { role: "admin", name: "N" } }];
  const s = await open(OWNER, { db, lang: "ru" });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); const bad = [];
    const bar = await p.evaluate(() => document.getElementById("spbar").getAttribute("aria-label")); if (!/Специалисты/.test(bar)) bad.push("bar: " + bar);
    await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(200); await p.click('#top [data-act="shift"][data-n="1"]'); await p.waitForTimeout(400);
    await p.click('#main [data-act="edit-appt"]'); await p.waitForTimeout(500); await p.fill("#f-name", "Другой"); await p.fill("#f-phone", "055 999 88 77"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(400);
    const e = await p.evaluate(() => document.getElementById("f-err").textContent); if (!/другой пациент/.test(e) || /Ləğv/.test(e)) bad.push("swap: " + e); await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400); await p.click('[data-act="p-sec"][data-id="conf"]'); await p.waitForTimeout(300);
    const h = await p.evaluate(() => [document.getElementById("plist").innerText, [...document.querySelectorAll("#plist .links a")].map((x) => x.textContent.trim()).filter(Boolean)[0]]), q = (h[0].match(/«([^»]+)» открывает/) || [])[1]; if (q !== h[1]) bad.push("hint «" + q + "», button «" + h[1] + "»");
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(300); await p.click('[data-act="audit"]'); await p.waitForTimeout(600);
    const j = await p.evaluate(() => document.querySelector("#au-list .auch").innerText); if (/admin/i.test(j)) bad.push("journal: " + j);
    check(!bad.length, bad.join("; "));
  } finally { await s.close(); }
};
