// 02.01.2027: a double tap: the second touch ticked what the first one had brought under the finger. On a free hour — «Rezerv» of the form just
// opened; on «Qrafik» — a working day; on a person in «Kim kimin seansını dəyişə bilər» — a right; on «Sil» of an unsaved booking, «Geri
// qaytar» in «Ləğv olunanlar» — the next one of the list. One double tap is one action; a tap a moment later still counts.
const { open, check, seed, uuid, R1, OWNER, AGENT } = require("../lib");
module.exports = async () => {
  const db = seed(), day = "2027-01-20", z = Object.assign(db.appts[0], { date: day, time: "20:00" });
  for (let i = 0; i < 7; i++) db.appts.push(Object.assign({}, z, { id: uuid(), date: "2027-01-22", time: String(8 + 2 * i).padStart(2, "0") + ":00", status: "cancel", name: "Ləğv " + "ABCDEFG"[i], phone: "050 234 56 7" + i, cancelled_at: day + "T0" + (1 + i) + ":00:00Z", cancelled_by: AGENT }));
  db.readers.push(Object.assign({}, db.readers[0], { id: "aaaaaaaa-0000-4000-8000-000000000003", name: "Zeyd" }), Object.assign({}, db.readers[0], { id: "aaaaaaaa-0000-4000-8000-000000000004", name: "Vüqar" }));
  for (let i = 0; i < 6; i++) db.staff.push({ id: uuid(), name: "Agent " + i, role: "agent", want: null, created_at: "2026-11-01T00:00:00Z", hide_stats: false });
  db.app_settings = [];
  const s = await open(OWNER, { db, clock: day + "T05:10:00Z", viewport: { width: 390, height: 760 } });
  try {
    const p = s.page, bad = []; p.setDefaultTimeout(20000); await p.locator("#tabs:not([hidden])").waitFor(); await p.locator("#cal .ev").first().waitFor(); await p.waitForTimeout(1000);
    // two touches at one place 300 ms apart by their own time; the second one when `q` stands there (a busy computer draws later than a phone)
    const tap2 = (x, y, q) => p.evaluate(([x, y, q]) => new Promise((res) => { const t0 = performance.now(), hit = (d) => { const ev = new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y }); Object.defineProperty(ev, "timeStamp", { value: t0 + d }); document.elementFromPoint(x, y).dispatchEvent(ev); };
      hit(0); let n = 0; const w = () => { const t = document.elementFromPoint(x, y); if (++n < 60 && q && !(t && t.closest(q))) return setTimeout(w, 40); hit(300); res(!q || !!(t && t.closest(q))); }; setTimeout(w, 40); }), [x, y, q]);
    const mid = async (l) => { await l.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const shut = async () => { await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c && !document.getElementById("overlay").hidden) c.click(); }); await p.waitForTimeout(900); };
    // a free hour of the calendar, where «Rezerv» of the short form comes
    await p.evaluate(() => { const c = document.querySelector('#cal [data-act="newat"]'), r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + 20, clientY: 320 })); }); await p.waitForTimeout(1500);
    const at = await p.evaluate(() => { const r = document.querySelector("#f-hold").closest("label").getBoundingClientRect(); return [r.left + 60, r.top + r.height / 2]; }); await shut();
    check(await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest('[data-act="newat"]'), at), "a free hour stands under «Rezerv»");
    check(await tap2(at[0], at[1], "#sheet label"), "the form opened under the finger"); await p.waitForTimeout(500);
    if (await p.evaluate(() => document.getElementById("f-hold").checked)) bad.push("«Rezerv» ticked by the second touch"); else { await p.mouse.click(at[0], at[1]); check(await p.evaluate(() => document.getElementById("f-hold").checked), "a tap a moment later ticks «Rezerv»"); }
    await shut();
    // unsaved bookings
    for (const n of ["Birinci", "İkinci", "Üçüncü"]) { await p.click("#fab"); await p.waitForTimeout(900); await p.fill("#f-name", n); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(900); }
    check((await p.locator(".draftbox").count()) === 3, "three unsaved bookings"); let m = await mid(p.locator('[data-act="draft-drop"]').first()); await tap2(m[0], m[1]); await p.waitForTimeout(700);
    const left = await p.locator(".draftbox").count(); if (left !== 2) bad.push("«Sil» of one unsaved booking left " + left + " of 3");
    await p.evaluate(() => { localStorage.removeItem("ruqya.draft.v1"); });
    // «Ləğv olunanlar»
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(900); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(900);
    m = await mid(p.locator('#plist [data-act="status"]').nth(1)); await tap2(m[0], m[1]); await p.waitForTimeout(900);
    const back = db.appts.filter((a) => /^Ləğv/.test(a.name) && a.status === "wait").length; if (back !== 1) bad.push("«Geri qaytar» brought back " + back);
    // «Qrafik» and the rights
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(1000); await p.click('[data-act="set-sec"][data-id="spec"]'); await p.waitForTimeout(700);
    const on = () => p.evaluate(() => [...document.querySelectorAll("#sheet input[type=checkbox]")].map((c) => +c.checked).join(""));
    let hit = 0;
    for (const f of [1, 2, 3]) { const wb = await p.locator('[data-act="work"]').nth(f).boundingBox(); await tap2(wb.x + wb.width / 2, wb.y + wb.height / 2, "#sheet"); await p.waitForTimeout(500); const v = await on(); if (v !== "1111110") bad.push("«Qrafik»: days " + v); if (v) hit++; await shut(); }
    check(hit === 3, "the schedule opened");
    await p.click('[data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(700); await p.click('[data-act="grants"]'); await p.waitForTimeout(1200);
    const n = await p.locator('#sheet [data-act="grant-ed"]').count();
    for (let i = 0; i < n; i += 2) { const g = await p.locator('#sheet [data-act="grant-ed"]').nth(i).boundingBox(); if (!g || g.y + g.height > 760) break; await tap2(g.x + 60, g.y + g.height / 2); await p.waitForTimeout(500); const v = await on(); if (/1/.test(v)) bad.push("a right ticked: " + v); await p.evaluate(() => { const b = document.querySelector('#sheet [data-act="grant-back"]'); if (b) b.click(); }); await p.waitForTimeout(700); }
    check(!bad.length, bad.join("; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
