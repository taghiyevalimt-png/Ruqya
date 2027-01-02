// 05.12 (owner): «В настройках … выбрать кто у кого может изменить» сеансы. Ayarlar → İşçilər → «Kim kimin seansını
// dəyişə bilər»: an admin picks an employee and ticks whose sessions he may change; kept in app_settings «edit_grants».
// The chosen editor gets «Dəyiş» and «Ləğv et» on those sessions, but not «tamamilə sil» (deleting stays with the author
// and admins); without the grant there is no «Dəyiş». Russian texts, no page errors.
const { open, check, OWNER, AGENT, SPEC, seed, uuid, bakuToday } = require("../lib");
module.exports = async () => {
  const A2 = uuid(), now = new Date().toISOString(), t = bakuToday(), ID = uuid();
  const mk = (g) => { const db = seed();
    db.staff.push({ id: A2, name: "Tahirə", role: "agent", want: null, created_at: now, hide_stats: false });
    db.appts = [{ id: ID, reader_id: db.readers[0].id, date: t, time: "22:00", duration: 60, name: "Nurlananın pasiyenti", phone: "050 111 22 44", price: 130, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }];
    db.app_settings = g ? [{ id: "edit_grants", value: { g }, updated_at: now }] : [];
    return db; };
  // ---- the owner sets «Tahirə may change Nurlana's sessions»
  {
    const s = await open(OWNER, { db: mk(null) });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300);
      await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(300);
      check(await p.locator('#main [data-act="grants"]').count() === 1, "Ayarlar → İşçilər has «Kim kimin seansını dəyişə bilər»");
      await p.click('#main [data-act="grants"]'); await p.locator("#sheet .rhlist").waitFor();
      const people = await p.evaluate(() => [...document.querySelectorAll('#sheet [data-act="grant-ed"]')].map((b) => b.textContent));
      check(people.length === 3 && people.some((x) => /Tahirə/.test(x)) && people.some((x) => /Əli/.test(x)) && !people.some((x) => /^Admin/.test(x)), "specialists and agents are listed, not admins: " + JSON.stringify(people));
      await p.click('#sheet [data-act="grant-ed"][data-id="' + A2 + '"]'); await p.waitForTimeout(500); await p.locator('#sheet input[data-k]').first().waitFor();
      const boxes = await p.evaluate(() => [...document.querySelectorAll('#sheet input[data-k]')].map((c) => c.dataset.k));
      check(boxes.length === 2 && !boxes.includes(A2), "for Tahirə: everyone else to tick, not herself: " + boxes.length);
      await p.check('#sheet input[data-k="' + AGENT + '"]');
      await p.click('#sheet [data-act="grant-save"]'); await p.waitForTimeout(700);
      const v = (s.db.app_settings.find((x) => x.id === "edit_grants") || {}).value;
      check(v && JSON.stringify(v.g) === JSON.stringify({ [A2]: [AGENT] }), "kept on the server: " + JSON.stringify(v));
      const row = await p.textContent('#sheet [data-act="grant-ed"][data-id="' + A2 + '"]');
      check(/1/.test(row), "the list shows Tahirə has 1 person: " + row);
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  const view = async (who, g, lang) => {
    const s = await open(who, { db: mk(g), lang });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click(`[data-act="view-appt"][data-id="${ID}"]`); await p.locator('#sheet [data-act="appt-copy"]').waitFor();
      const r = { edit: await p.locator('#sheet [data-act="edit-appt"]').count(), cancel: await p.locator('#sheet [data-act="cancel-appt"]').count(), del: await p.locator('#sheet [data-act="del-appt"]').count(), errs: s.errors.slice(), body: await p.evaluate(() => document.body.innerText) };
      if (r.edit) { await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-name").waitFor(); await p.fill("#f-note", "Tahirə dəyişdi").catch(() => {}); await p.click('[data-act="save-appt"]'); await p.waitForTimeout(900);
        r.saved = (s.db.appts.find((a) => a.id === ID) || {}).note; r.by = (s.db.appts.find((a) => a.id === ID) || {}).created_by; r.errs = s.errors.slice(); }
      return r;
    } finally { await s.close(); }
  };
  let r = await view(A2, null);
  check(!r.edit && !r.cancel && !r.del, "without a grant Tahirə cannot change Nurlana's session: " + JSON.stringify({ e: r.edit, c: r.cancel, d: r.del }));
  r = await view(A2, { [A2]: [AGENT] });
  check(r.edit === 1 && r.cancel === 1 && r.del === 0, "with the grant: «Dəyiş» and «Ləğv et», no «sil»: " + JSON.stringify({ e: r.edit, c: r.cancel, d: r.del }));
  check(r.saved === "Tahirə dəyişdi" && r.by === AGENT, "her change is saved, the author stays Nurlana: " + JSON.stringify({ n: r.saved, by: r.by }));
  check(!r.errs.length, "no page errors: " + r.errs.join(" | "));
  r = await view(SPEC, { [A2]: [AGENT] });
  check(!r.edit, "a grant for Tahirə gives nothing to someone else (Əli)");
  // Russian
  {
    const s = await open(OWNER, { db: mk({ [A2]: [AGENT] }), lang: "ru" });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(300);
      const b = await p.textContent('#main [data-act="grants"]');
      check(/Кто чьи сеансы может менять/.test(b) && /1/.test(b), "Russian button with the count: " + b);
      await p.click('#main [data-act="grants"]'); await p.locator("#sheet .rhlist").waitFor();
      const tx = await p.evaluate(() => document.querySelector("#sheet").innerText);
      check(/Выберите сотрудника/.test(tx) && /только свои/.test(tx) && !/Kim kimin|yalnız özününkü/.test(tx), "Russian sheet: " + tx.slice(0, 300));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
