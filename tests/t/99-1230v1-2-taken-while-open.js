// 30.12: the admin takes the permission away while the form is open on the agent's phone. The forbidden specialist's button went away at the
// next tap but he stayed chosen inside: «Mütəxəssisi seçin.» for ever; with no permission left «Yadda saxla» and «Sil» did nothing at all;
// a break «Hamısı» given to one specialist then stood twice.
const L = require("../lib"), { check } = L;
const setts = async (p) => { await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.waitForTimeout(300); };
const card = async (p) => { await setts(p); await p.locator('#main [data-act="brk-open"]:not([disabled])').first().click(); await p.waitForTimeout(400); };
const edit = async (p) => { await card(p); await p.click('#sheet [data-act="brk-edit-all"]'); await p.locator("#b-title").waitFor(); };
module.exports = async () => {
  const mk = () => { const db = L.seed(); db.breaks = []; db.app_settings = []; return db; };
  const row = (rid, x) => Object.assign({ id: L.uuid(), title: "Namaz", start_time: "22:00", end_time: "22:30", reader_id: rid, days: null, date_from: L.bakuToday(), date_to: null, skip: null, mday: null, created_at: "2026-11-01T00:00:00Z" }, x);
  const go = async (db, f) => { const s = await L.open(L.AGENT, { db, rt: true }), p = s.page; p.setDefaultTimeout(15000);
    try { await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(2500);
      const rule = async (r) => { const v = { id: "brk_grants", value: { r }, updated_at: new Date().toISOString() }; db.app_settings = [v]; s.ctl.rt("INSERT", "app_settings", v); await p.waitForTimeout(700); };
      await f(p, rule, s); check(!s.errors.length, s.errors.join(" | ")); } finally { await s.close(); } };
  const err = (p) => p.evaluate(() => { const e = document.getElementById("b-err"); return e && !e.hidden ? e.textContent : ""; });
  const say = (p) => p.evaluate(() => { const e = document.getElementById("b-err"); return (e && !e.hidden ? e.textContent : "") + " " + [...document.querySelectorAll(".toast,.msg,.banner,#msg,#toast,.notice")].map((x) => x.textContent).join(" "); });
  const form = async (p, d) => { await setts(p); await p.click('#main [data-act="new-break"]'); await p.locator("#b-title").waitFor(); for (const k of Object.keys(d)) await p.click('#sheet [data-act="b-who"][data-id="' + k + '"]'); await p.fill("#b-start", "22:00"); await p.fill("#b-end", "22:30"); await p.fill("#b-title", "Yemək"); };
  // two chosen, one taken away
  let db = mk(), [A, V] = db.readers.filter((r) => !r.archived);
  await go(db, async (p, rule) => {
    await form(p, { [A.id]: 1, [V.id]: 1 }); await rule({ [A.id]: [] });
    await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(400);
    const e = await err(p); check(e.includes(A.name) && !db.breaks.length, "it says whose breaks are closed: " + e);
    check(await p.inputValue("#b-title") === "Yemək", "what was typed stays");
    for (let i = 0; i < 2 && await p.locator('#sheet [data-act="save-break"]').count(); i++) { await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(700); }
    check(db.breaks.length === 1 && db.breaks[0].reader_id === V.id, "the allowed one is saved: " + JSON.stringify(db.breaks) + (await err(p)));
  });
  // everything taken away
  db = mk(); const none = {}; db.readers.forEach((r) => { none[r.id] = []; });
  await go(db, async (p, rule) => { await form(p, { [A.id]: 1 }); await rule(none); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(400); check(/icazə/.test(await say(p)), "«save» answers: " + await say(p)); });
  db = mk(); db.breaks = [row(A.id)];
  await go(db, async (p, rule) => { await edit(p); await rule(none);
    await p.click('#sheet [data-act="brk-del"]'); await p.waitForTimeout(400); check(/icazə/.test(await say(p)), "«Sil» answers: " + await say(p)); check(db.breaks.length === 1, "and deletes nothing"); });
  // the list window of Ayarlar: no buttons that do nothing
  db = mk(); db.breaks = [row(A.id), row(V.id)];
  await go(db, async (p, rule) => { await card(p);
    check(await p.locator('#sheet [data-act="brk-edit-all"]').count() === 1, "open"); await rule({ [A.id]: [], [V.id]: [] });
    check(await p.locator('#sheet [data-act="brk-edit-all"],#sheet [data-act="del-breaks"]').count() === 0 && /icazə/.test(await p.textContent("#sheet")), "closed for him: " + await p.textContent("#sheet")); });
  // «Hamısı» was open: given to one allowed specialist it stood twice
  db = mk(); db.breaks = [row(null)];
  await go(db, async (p, rule) => { await edit(p); await rule({ [A.id]: [] });
    await p.click('#sheet [data-act="b-who"][data-id="' + V.id + '"]'); for (let i = 0; i < 2 && await p.locator('#sheet [data-act="save-break"]').count(); i++) { await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(800); }
    check(db.breaks.length === 1 && !db.breaks[0].reader_id, "the break of everybody is left alone: " + JSON.stringify(db.breaks)); });
};
