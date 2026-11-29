// Owner 29.11: «Qeydiyyat statistikasında bütün satış agentləri görsənməli deyil. … məhz bu statistikada kimlərin
// nəticələrinin görsənəcəyini edit etmək üçün düymə qoy … Qeydiyyat statistikası üçün ayrıca olsun».
// An admin chooses, from the Qeydiyyat card («Kimlər görünsün») or in the person's window (Ayarlar → İşçilər), who is
// left out of THIS statistic only; it is kept on the server (app_settings «reg_hide»), the rest of the statistics stay.
const { open, check, OWNER, AGENT, seed, uuid, bakuToday } = require("../lib");
module.exports = async () => {
  const A2 = uuid(), A3 = uuid(), now = new Date().toISOString(), t = bakuToday();
  const mk = (hide) => { const db = seed();
    db.staff.push({ id: A2, name: "Tahirə", role: "agent", want: null, created_at: now, hide_stats: false }, { id: A3, name: "Asiya", role: "agent", want: null, created_at: now, hide_stats: false });
    db.registrations = [
      { id: uuid(), phone: "050 111 11 11", created_by: AGENT, created_at: now },
      { id: uuid(), phone: "050 111 11 12", created_by: AGENT, created_at: now },
      { id: uuid(), phone: "050 111 11 13", created_by: A2, created_at: now }];
    db.app_settings = hide ? [{ id: "reg_hide", value: { ids: hide }, updated_at: now }] : [];
    return db; };
  const rows = (p) => p.evaluate(() => { const card = [...document.querySelectorAll('#main .pay.sess')].find((c) => /^reg-/.test(c.dataset.st || "")); if (!card) return null;
    return { names: [...card.querySelectorAll("tbody tr")].map((tr) => tr.children[0].textContent.trim() + "=" + (tr.children[1] ? tr.children[1].textContent.trim() : "")), total: card.querySelector("tfoot td.num").textContent.trim(), btn: !!card.querySelector('[data-act="reg-vis"]') }; });
  const toReg = async (p) => { await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await p.click('#top [data-act="st-sec"][data-id="reg"]'); await p.waitForTimeout(500); };
  // ---- the owner
  {
    const s = await open(OWNER, { db: mk(null), viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await toReg(p);
      let r = await rows(p);
      check(r && r.names.includes("Nurlana=2") && r.names.includes("Tahirə=1") && r.names.includes("Asiya=0") && r.total === "3", "at first everybody: " + JSON.stringify(r));
      check(r.btn, "an admin has «Kimlər görünsün» on the card");
      // from the card: leave out Tahirə and Asiya
      await p.click('#main [data-act="reg-vis"]'); await p.locator("#sheet .rhlist").waitFor();
      const boxes = await p.evaluate(() => [...document.querySelectorAll('#sheet input[data-k]')].map((c) => ({ k: c.dataset.k, on: c.checked, name: c.parentNode.textContent.trim() })));
      check(boxes.length >= 3 && boxes.every((b) => b.on), "the window lists the people, all ticked: " + JSON.stringify(boxes.map((b) => b.name)));
      await p.uncheck('#sheet input[data-k="' + A2 + '"]'); await p.uncheck('#sheet input[data-k="' + A3 + '"]');
      await p.click('#sheet [data-act="reg-vis-save"]'); await p.waitForTimeout(600);
      r = await rows(p);
      check(r.names.includes("Nurlana=2") && !r.names.some((x) => /Tahirə|Asiya/.test(x)) && r.total === "2", "Tahirə and Asiya left out, «Cəmi» without them: " + JSON.stringify(r));
      const v = (s.db.app_settings.find((x) => x.id === "reg_hide") || {}).value;
      check(v && JSON.stringify(v.ids.slice().sort()) === JSON.stringify([A2, A3].sort()), "kept on the server: " + JSON.stringify(v));
      // the rest of the statistics is untouched (Asiya / Tahirə are not «Statistikada göstərmə»)
      check(!s.db.staff.find((x) => x.id === A2).hide_stats, "«Statistikada göstərmə» is not changed");
      // in the person's window: Tahirə back
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400);
      await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(400);
      await p.click('#main [data-act="edit-staff"][data-id="' + A2 + '"]'); await p.locator("#s-reghide").waitFor();
      check(await p.isChecked("#s-reghide"), "her window shows «Qeydiyyat statistikasında göstərmə» ticked");
      check(await p.locator("#s-hide").count() === 1 && !(await p.isChecked("#s-hide")), "the general «Statistikada göstərmə» is separate and off");
      // switching the role keeps the tick as it was set
      await p.uncheck("#s-reghide"); await p.click('#sheet [data-act="st-role"][data-id="admin"]'); await p.waitForTimeout(150); await p.click('#sheet [data-act="st-role"][data-id="agent"]'); await p.waitForTimeout(150);
      check(!(await p.isChecked("#s-reghide")), "the tick stays when the role buttons are pressed");
      await p.click('#sheet [data-act="save-staff"]'); await p.waitForTimeout(600);
      const v2 = (s.db.app_settings.find((x) => x.id === "reg_hide") || {}).value;
      check(v2 && JSON.stringify(v2.ids) === JSON.stringify([A3]), "saved from her window: only Asiya left out: " + JSON.stringify(v2));
      await toReg(p); r = await rows(p);
      check(r.names.includes("Tahirə=1") && !r.names.some((x) => /Asiya/.test(x)) && r.total === "3", "Tahirə is back in the table: " + JSON.stringify(r));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // ---- an agent: the same list (from the server), no button; Russian
  {
    const s = await open(AGENT, { db: mk([A3]), lang: "ru", viewport: { width: 360, height: 760 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await toReg(p); const r = await rows(p);
      check(r && !r.names.some((x) => /Asiya/.test(x)) && r.names.includes("Tahirə=1"), "an agent sees the same choice: " + JSON.stringify(r));
      check(!r.btn, "only an admin has the button");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  {
    const s = await open(OWNER, { db: mk(null), lang: "ru", viewport: { width: 320, height: 700 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await toReg(p);
      check(/Кого показывать/.test(await p.textContent('#main [data-act="reg-vis"]')), "the button in Russian");
      const fit = await p.evaluate(() => { const b = document.querySelector('#main [data-act="reg-vis"]'); return b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= innerWidth; });
      check(fit, "the button fits on 320 px");
      await p.click('#main [data-act="reg-vis"]'); await p.locator("#sheet .rhlist").waitFor();
      check(/Кого показывать/.test(await p.textContent("#sheet h2")), "the window in Russian");
      await p.screenshot({ path: __dirname + "/../out/reg-hide-ru-320.png" });
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
// 29.11 (owner: «Не работают эти вещи»): when the server refuses the choice (as before sql/2026-11-reg-hide.sql), the app
// says so and puts the table back — it never looks saved when it is not
module.exports.refused = true;
const __orig = module.exports;
module.exports = async () => {
  await __orig();
  const { open, check, OWNER, AGENT, seed, uuid } = require("../lib");
  const A2 = uuid(), now = new Date().toISOString();
  const db = seed(); db.staff.push({ id: A2, name: "Tahirə", role: "agent", want: null, created_at: now, hide_stats: false });
  db.registrations = [{ id: uuid(), phone: "050 111 11 13", created_by: A2, created_at: now }]; db.app_settings = [];
  const s = await open(OWNER, { db, viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; s.ctl.onlyPresets = true;
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await p.click('#top [data-act="st-sec"][data-id="reg"]'); await p.waitForTimeout(500);
    await p.click('#main [data-act="reg-vis"]'); await p.locator("#sheet .rhlist").waitFor();
    await p.uncheck('#sheet input[data-k="' + A2 + '"]'); await p.click('#sheet [data-act="reg-vis-save"]'); await p.waitForTimeout(1200);
    const txt = await p.textContent("body");
    check(/Tahirə/.test(await p.textContent("#main")), "refused by the server: Tahirə is back in the table");
    check(/yadda saxlanmadı|alınmadı|xəta|Xəta|olmadı/i.test(txt), "and the app says it was not saved: " + (await p.evaluate(() => [...document.querySelectorAll(".toast,.flash,#flash,[role=alert],[role=status]")].map((e) => e.textContent).join(" | "))));
  } finally { await s.close(); }
};
