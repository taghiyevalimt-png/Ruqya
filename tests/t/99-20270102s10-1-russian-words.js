// Russian texts (02.01.2027): the text of a table for WhatsApp said «30 регистрации», «17 записал, 0 отмена»; the window of a corrected
// number «Записал · месячная · …»; the hint for iPhone under the ready PDF named a button «Загрузить» that is not there; a prolonged
// reserve was «Резерв продлён: Резерв · до …» (in Azerbaijani too).
const { open, seed, check, OWNER, SPEC, AGENT, R1 } = require("../lib");
const CLOCK = "2027-01-20T09:10:00Z", T = "2027-01-20", at = T + "T05:00:00Z";
const grab = () => { window.__c = []; try { Object.defineProperty(navigator, "clipboard", { value: { writeText: (t) => { window.__c.push(t); return Promise.resolve(); } }, configurable: true }); } catch (e) {} document.execCommand = () => { const a = document.activeElement; window.__c.push((a && a.value) || ""); return true; }; };
const base = () => { const db = seed(); db.appts = [0, 1, 2].map((i) => ({ ...db.appts[0], id: "e0000000-0000-4000-8000-00000000000" + i, date: T, time: 15 + 2 * i + ":00", name: "Pasiyent " + "ABC"[i], phone: "050 222 33 1" + i, created_at: at, updated_at: at }));
  db.appts.push({ ...db.appts[0], id: "e0000000-0000-4000-8000-000000000009", date: "2027-01-28", time: "15:00", name: "Rezerv", phone: "050 222 33 19", status: "hold", hold_until: "2027-01-22T12:00:00Z" });
  db.registrations = [0, 1, 2, 3, 4].map((i) => ({ id: "90000000-0000-4000-8000-00000000000" + i, phone: "055310000" + i, created_by: i ? AGENT : OWNER, created_at: at })); return db; };
module.exports = async () => {
  const bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  const run = async (who, lang, f) => { const s = await open(who, { db: base(), clock: CLOCK, lang, init: [grab, null] }); try { s.page.setDefaultTimeout(30000); await s.page.locator("#tabs:not([hidden])").waitFor(); await s.page.waitForTimeout(600); await f(s.page); ok(!s.errors.length, s.errors.join()); } finally { await s.close(); } };
  const copied = async (p) => { await p.locator('#main [data-act="st-copy-t"]').first().click(); await p.waitForFunction(() => window.__c.length); return p.evaluate(() => window.__c.splice(0)[0]); };
  await run(OWNER, "ru", async (p) => {
    await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="reg"]'); await p.waitForTimeout(400);
    const t = await copied(p); ok(/Admin - 1 регистрация\n/.test(t) && /Nurlana - 4 регистрации\n/.test(t) && /Итого - 5 регистраций$/.test(t), "registrations: " + t);
    await p.click('#top [data-act="st-sec"][data-id="cmonth"]'); await p.locator('#main [data-act="st-edit"]').first().click(); await p.locator("#se-v").waitFor();
    const h = await p.$eval("#sheet .hint", (e) => e.textContent); ok(/· за месяц ·/.test(h), "the window of a number: " + h); await p.waitForTimeout(700); await p.locator('#sheet [data-act="close"]').first().click(); await p.waitForTimeout(700);
    await p.click('[data-act="pdf"]'); await p.locator("#sheet a[download]").waitFor();
    const b = await p.$eval("#sheet a[download]", (e) => e.textContent.trim()), i = await p.$eval("#sheet", (e) => e.textContent); ok(i.includes("нажмите «" + b + "»"), "the hint names the button «" + b + "»: " + i.slice(-120));
  });
  await run(SPEC, "ru", async (p) => { await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(400); const t = await copied(p); ok(/Nurlana - записал 3, успешно 0, отмена 0/.test(t), "specialist: " + t); });
  for (const [lang, want] of [["ru", "Резерв продлён: до 25 января, 16:00."], ["", "Rezerv uzadıldı: 25 yanvar, 16:00-dək."]]) await run(AGENT, lang, async (p) => {
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.locator('#main .visit, #main [data-act="view-appt"]').first().waitFor();
    await p.locator('#main [data-act="view-appt"]').first().click(); await p.waitForTimeout(700); await p.locator('#sheet [data-act="hold-more"]').click(); await p.locator("#toast").waitFor();
    const t = await p.$eval("#toast", (e) => e.textContent); ok(t.trim() === want, "a reserve prolonged: " + t); });
  check(!bad.length, bad.join("; "));
};
