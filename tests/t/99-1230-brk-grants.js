// 30.12 (owner): «Admin hansısa mütəxəssisinin fasilələrini dəyişmək üçün icazəni müəyyən şəxslərə versin, bununla bağlı ayarlarda funksiya
// yaransın». Ayarlar → Fasilələr → «Fasilələri kim dəyişə bilər». Not chosen: every agent, as before.
const { open, check, OWNER, AGENT, SPEC, seed, uuid, bakuToday } = require("../lib");
module.exports = async () => {
  const A2 = uuid(), now = new Date().toISOString(), t = bakuToday(), B1 = uuid(), B2 = uuid();
  let R1, R2;
  const mk = (r) => { const db = seed();
    db.staff.push({ id: A2, name: "Tahirə", role: "agent", want: null, created_at: now, hide_stats: false });
    const sp = db.staff.find((x) => x.id === SPEC).name; R1 = db.readers.find((x) => x.name === sp).id; R2 = db.readers.find((x) => x.id !== R1 && !x.archived).id;
    const b = (id, rid) => ({ id, title: "Namaz", start_time: "22:00", end_time: "22:30", reader_id: rid, days: null, date_from: t, date_to: null, skip: null, mday: null, created_at: now });
    db.breaks = [b(B1, R1), b(B2, R2)]; db.app_settings = r ? [{ id: "brk_grants", value: { r }, updated_at: now }] : []; return db; };
  const go = async (who, r, f, o) => { const s = await open(who, Object.assign({ db: typeof r === "function" ? r() : mk(r) }, o || {}));
    try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); await f(s, p); check(!s.errors.length, "no page errors: " + s.errors.join(" | ")); } finally { await s.close(); } };
  const setts = async (p) => { await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); const b = p.locator('#top [data-act="set-sec"][data-id="breaks"]'); if (await b.count()) await b.click(); await p.waitForTimeout(300); };
  // the chips of Ayarlar → Fasilələr that open (o) or not (x), by specialist
  const chips = (p) => p.evaluate(() => [...document.querySelectorAll("#main .bgrp")].map((g) => g.querySelector(".bnames").innerText.replace(/\n/g, "+") + ":" + [...g.querySelectorAll(".bchip")].map((c) => (c.disabled ? "x" : "o")).join("")));
  const can = async (p, rid, db) => { const nm = db.readers.find((r) => r.id === rid).name; return (await chips(p)).filter((x) => x.split(":")[0].split("+").includes(nm)).map((x) => x.split(":")[1]).join(); };
  const cal = async (p, title, n) => { await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(500); await p.locator("#cal .brk", { hasText: title }).nth(n).click(); await p.locator("#sheet h2").waitFor(); await p.waitForTimeout(300); };
  const val = (s) => ((s.db.app_settings.find((x) => x.id === "brk_grants") || {}).value || {}).r;
  mk();
  // ---- the admin's window
  await go(OWNER, null, async (s, p) => {
    await setts(p); check(await p.locator('#main [data-act="brkgr"]').count() === 1, "the button is in Ayarlar → Fasilələr");
    await p.click('#main [data-act="brkgr"]'); const row = '#sheet [data-act="brkgr-ed"][data-id="' + R1 + '"]';
    check(/bütün satış agentləri/.test(await p.textContent(row)), "nothing chosen yet: " + await p.textContent(row));
    await p.click(row); await p.waitForTimeout(500); const st = () => p.evaluate(() => [...document.querySelectorAll("#sheet input")].map((c) => (c.dataset.k || "own") + ":" + c.checked + ":" + c.disabled));
    const s0 = await st(); check(s0.includes("own:true:true") && s0.includes(AGENT + ":true:false") && s0.includes(A2 + ":true:false") && !s0.some((x) => x.startsWith(OWNER)), "agents ticked, himself always, no admins: " + s0);
    await p.click('#sheet [data-act="brkgr-save"]'); await p.waitForTimeout(300); check(val(s) === undefined, "nothing changed — nothing written");
    await p.click(row); await p.waitForTimeout(500); await p.click('#sheet [data-act="brkgr-none"]'); await p.check('#sheet input[data-k="' + A2 + '"]'); await p.click('#sheet [data-act="brkgr-save"]'); await p.waitForTimeout(700);
    check(JSON.stringify(val(s)) === JSON.stringify({ [R1]: [A2] }), "saved: " + JSON.stringify(val(s))); check(/Tahirə/.test(await p.textContent(row)), "the list names her: " + await p.textContent(row));
    // another admin meanwhile allowed one more person: only the tick changed here is changed
    await p.click(row); await p.waitForTimeout(500); s.db.app_settings.find((x) => x.id === "brk_grants").value = { r: { [R1]: [A2, SPEC], [R2]: [] } };
    await p.uncheck('#sheet input[data-k="' + A2 + '"]'); await p.click('#sheet [data-act="brkgr-save"]'); await p.waitForTimeout(700);
    check(JSON.stringify(val(s)[R2]) === "[]" && !val(s)[R1].includes(A2), "two admins: " + JSON.stringify(val(s)));
    await p.click(row); await p.waitForTimeout(500); await p.check('#sheet input[data-k="' + A2 + '"]'); await p.check('#sheet input[data-k="' + AGENT + '"]'); await p.click('#sheet [data-act="brkgr-save"]'); await p.waitForTimeout(700);
    check(!(R1 in val(s)), "all agents again = the choice is removed: " + JSON.stringify(val(s)));
    check(/yalnız/.test(await p.textContent('#sheet [data-act="brkgr-ed"][data-id="' + R2 + '"]')), "nobody chosen is told");
  });
  // ---- an agent who is not chosen
  await go(AGENT, { [R1]: [A2] }, async (s, p) => {
    await setts(p); check(await p.locator('#main [data-act="brkgr"]').count() === 0, "only admins see the setting");
    check(await can(p, R1, s.db) === "x" && await can(p, R2, s.db) === "o", "his chip is closed, the other opens: " + await chips(p));
    await p.click('#main [data-act="new-break"]'); await p.locator("#b-title").waitFor();
    const who = await p.evaluate(() => [...document.querySelectorAll('#sheet [data-act="b-who"]')].map((x) => x.dataset.id));
    check(!who.includes("") && !who.includes(R1) && who.includes(R2), "the form offers neither him nor «Hamısı»"); check(await p.locator("#sheet .brkno").count() === 1, "and says why");
    await p.click('#sheet [data-act="save-break"]'); check(/Mütəxəssisi seçin/.test(await p.textContent("#b-err")), "a specialist must be chosen"); const n = s.db.breaks.length; await p.click('#sheet [data-act="b-who"][data-id="' + R2 + '"]'); await p.fill("#b-title", "Yemək"); await p.fill("#b-start", "12:00"); await p.fill("#b-end", "13:00");   // a set hour: run at 22:00 it stood over «Namaz»
    await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(300); if (await p.locator('#sheet [data-act="save-break"]').count()) await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(700); check(s.db.breaks.length === n + 1 && s.db.breaks.every((b) => b.title !== "Yemək" || b.reader_id === R2), "saved for the other one");
    // the same «Namaz» of both on the calendar: his is only looked at; the other's is deleted and his stays
    let shut = 0, del = 0;
    for (const n of [0, 1]) { await cal(p, "Namaz", n); if (await p.locator('#sheet [data-act="brk-edit"]').count()) del = n; else { shut++; check(/icazə verdiyi/.test(await p.textContent("#sheet")), "it says who may"); } await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400); }
    check(shut === 1, "one of the two is closed"); await cal(p, "Namaz", del); await p.click('#sheet [data-act="brk-del"]'); await p.waitForTimeout(600); await p.click('#sheet [data-act="brk-scope"][data-id="all"]'); await p.waitForTimeout(900);
    check(s.db.breaks.some((b) => b.id === B1) && !s.db.breaks.some((b) => b.id === B2), "deleted only where allowed");
  });
  // ---- chosen people
  await go(A2, { [R1]: [A2] }, async (s, p) => { await setts(p); check(await can(p, R1, s.db) === "o" && await can(p, R2, s.db) === "o", "the chosen agent changes all"); await p.click('#main [data-act="new-break"]'); check(await p.locator('#sheet [data-act="b-who"][data-id=""]').count() === 1, "«Hamısı» too"); });
  await go(SPEC, { [R2]: [SPEC] }, async (s, p) => {
    await setts(p); const nm = s.db.readers.find((r) => r.id === R2).name; check((await p.textContent("#main")).includes(nm), "the specialist sees the colleague's breaks in Ayarlar");
    await p.click('#main [data-act="new-break"]'); const pr = await p.evaluate(() => [...document.querySelectorAll('#sheet [data-act="b-who"]')].map((x) => x.dataset.id + ":" + x.getAttribute("aria-pressed")).join());
    check(pr === R1 + ":true," + R2 + ":false", "own column is chosen, the colleague's offered: " + pr);
    await p.click('#sheet [data-act="b-who"][data-id="' + R1 + '"]'); await p.click('#sheet [data-act="b-who"][data-id="' + R2 + '"]'); await p.fill("#b-title", "Dərs"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(700);
    check(s.db.breaks.some((b) => b.title === "Dərs" && b.reader_id === R2), "his break for the colleague is saved");
  });
  await go(SPEC, null, async (s, p) => { await setts(p); check(await can(p, R1, s.db) === "o" && await can(p, R2, s.db) === "", "a specialist without a choice: only his own"); });
  await go(AGENT, null, async (s, p) => { await setts(p); check(await can(p, R1, s.db) === "o" && await can(p, R2, s.db) === "o", "nothing chosen: agents as before: " + await chips(p));
    s.db.app_settings = [{ id: "brk_grants", value: { r: { [R1]: [] } }, updated_at: new Date().toISOString() }]; await p.reload(); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500); await setts(p); check(await can(p, R1, s.db) === "x", "taken away: closed after the next load"); });
  await go(OWNER, { [R1]: [A2] }, async (s, p) => { await setts(p); check(/Кто может менять перерывы · 1/.test(await p.textContent('#main [data-act="brkgr"]')), "Russian button"); await p.click('#main [data-act="brkgr"]'); let x = await p.innerText("#sheet"); check(/все агенты продаж/.test(x) && !/satış|mütəxəssis/i.test(x), "Russian list: " + x); await p.click('#sheet [data-act="brkgr-ed"][data-id="' + R1 + '"]'); x = await p.innerText("#sheet"); check(/сам, всегда/.test(x) && !/satış|işarə|həmişə/i.test(x), "Russian window: " + x); }, { lang: "ru" });
};
