// 03.12 (owner): «Ləğv olunanlar» — a small table at the top, per agent: how many have ✅, ✅✅, ✅✅✅ «Satış edildi»
// and how many no mark yet; the list below it. The WhatsApp button of a cancelled booking opens the chat with the
// owner's message ready (also in the booking's window).
const { open, check, seed, uuid, bakuToday, OWNER, AGENT, R1, R2 } = require("../lib");
const AG2 = "33333333-3333-4333-8333-333333333333";
const now = new Date().toISOString();
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: bakuToday(-3), time: "10:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }, o);
const MSG = "Salam, necəsiniz? Ruqyaçı Sağlamlıq Mərkəzindən yazırıq, ümid edirik ki, özünüzü yaxşı hiss edirsiniz və işləriniz qaydasındadır. Keçən dəfə seansa qatıla bilməmişdiniz - arzu etsəniz, sizin üçün uyğun başqa bir vaxta yenidən görüş təyin edə bilərik. Xidmətinizdəyik.";
const textOf = (href) => { try { const u = new URL(href); return u.searchParams.get("text") || ""; } catch (e) { return ""; } };
module.exports = async () => {
  const db = seed();
  db.staff.push({ id: AG2, name: "Leyla", role: "agent", want: null, created_at: now, hide_stats: false });
  db.appts.push(
    ap({ name: "Nur Bir", phone: "050 100 00 01", follow: 1 }),
    ap({ name: "Nur Sıfır", phone: "050 100 00 02", time: "11:00" }),
    ap({ name: "Nur Sıfır İki", phone: "050 100 00 03", time: "12:00", reader_id: R2 }),
    ap({ name: "Ley İki", phone: "050 100 00 04", follow: 2, created_by: AG2, time: "13:00" }),
    ap({ name: "Ley Satış", phone: "050 100 00 05", follow: 3, created_by: AG2, time: "14:00" }),
    ap({ name: "Admin Yazdı", phone: "050 100 00 06", follow: 1, created_by: OWNER, time: "15:00" }),
  );
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(500);
    const rows = await p.$$eval("#plist .cstat tbody tr", (tr) => tr.map((r) => [...r.children].map((c) => c.textContent.trim())));
    const by = Object.fromEntries(rows.map((r) => [r[0], r.slice(1).join(",")]));
    // 19.12 (owner 18:26): «Satış edildi» (Ley Satış) left the list and the ✅✅✅ column is gone (no «Gəlmədi» ✅✅✅ here)
    const head = await p.$$eval("#plist .cstat thead th", (th) => th.map((c) => c.textContent.trim()));
    check(head.length === 4 && !head.includes("✅✅✅"), "no ✅✅✅ column: " + JSON.stringify(head));
    check(!/Ley Satış/.test(await p.textContent("#plist")), "the sold one is not in the list");
    check(by["Nurlana"] === "1,0,2", "Nurlana: ✅1 ✅✅0 none 2: " + JSON.stringify(rows));
    check(by["Leyla"] === "0,1,0", "Leyla: ✅0 ✅✅1 none 0: " + JSON.stringify(rows));
    check(by["Cəmi"] === "2,1,2", "total row: " + JSON.stringify(rows));
    // 03.12 (owner): admins apart, under «Adminlər», after the agents
    const names = rows.map((r) => r[0]);
    check(by["Admin"] === "1,0,0" && names.indexOf("Adminlər") > names.indexOf("Nurlana") && names.indexOf("Adminlər") > names.indexOf("Leyla") && names.indexOf("Admin") === names.indexOf("Adminlər") + 1 && names[names.length - 1] === "Cəmi", "admins apart: " + JSON.stringify(names));
    const order = await p.evaluate(() => { const t = document.querySelector("#plist .cstat"), c = document.querySelector("#plist .card"); return !!(t && c && (t.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    check(order, "the table is above the list");
    const fs = await p.$eval("#plist .cstat table", (e) => parseFloat(getComputedStyle(e).fontSize));
    check(fs <= 12.5, "the table is small: " + fs + "px");
    // the filter applies to the table too (specialist İlkin: only «Nur Sıfır İki»)
    await p.click('[data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips"); await p.click('#sheet [data-act="pf-tog"][data-g="r"][data-id="' + R2 + '"]'); await p.click('#sheet .btns [data-act="close"]'); await p.waitForTimeout(400);
    const r2 = await p.$$eval("#plist .cstat tbody tr", (tr) => tr.map((r) => [...r.children].map((c) => c.textContent.trim()).join(",")));
    check(r2.length === 1 && r2[0] === "Nurlana,0,0,1", "table follows the filter: " + JSON.stringify(r2));
    await p.click('#main [data-act="pf-clear"]'); await p.waitForTimeout(400);
    // WhatsApp with the message, in the list and in the booking's window
    const hrefs = await p.$$eval('#plist .card a[href*="wa.me"], #plist .card a[href*="whatsapp"]', (a) => a.map((x) => x.href));
    check(hrefs.length === 5 && hrefs.every((h) => textOf(h) === MSG), "every WhatsApp button has the message: " + hrefs.slice(0, 2).join(" | "));
    await p.click("#plist >> text=Nur Bir"); await p.waitForSelector("#sheet .ccontact");
    const h2 = await p.$eval('#sheet .ccontact a[href*="wa.me"], #sheet .ccontact a[href*="whatsapp"]', (a) => a.href);
    check(textOf(h2) === MSG, "the booking's window too: " + h2.slice(0, 120));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
