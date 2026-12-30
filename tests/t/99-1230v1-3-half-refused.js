// 30.12: a break of two specialists; the permission for one was taken away a moment ago and this phone does not know yet (it was asleep). The server
// changed / deleted only the allowed row and nothing was said: this phone went on showing the other's break moved or gone.
const L = require("../lib"), { check } = L;
const setts = async (p) => { await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(300); await p.click('[data-act="set-sec"][data-id="breaks"]'); await p.waitForTimeout(300); };
const card = async (p) => { await setts(p); await p.locator('#main [data-act="brk-open"]:not([disabled])').first().click(); await p.waitForTimeout(400); };
const edit = async (p) => { await card(p); await p.click('#sheet [data-act="brk-edit-all"]'); await p.locator("#b-title").waitFor(); };
module.exports = async () => {
  for (const how of ["edit", "del", "list"]) {
    const db = L.seed(), [A, V] = db.readers.filter((r) => !r.archived), ids = [L.uuid(), L.uuid()]; db.app_settings = [];
    db.breaks = [A, V].map((r, i) => ({ id: ids[i], title: "Namaz", start_time: "22:00", end_time: "22:30", reader_id: r.id, days: null, date_from: L.bakuToday(), date_to: null, skip: null, mday: null, created_at: "2026-11-01T00:00:00Z" }));
    const s = await L.open(L.AGENT, { db }), p = s.page; p.setDefaultTimeout(15000);
    try {
      await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
      await (how === "list" ? card(p) : edit(p));
      db.app_settings = [{ id: "brk_grants", value: { r: { [A.id]: [] } }, updated_at: new Date().toISOString() }];
      if (how === "edit") { await p.fill("#b-start", "21:00"); await p.fill("#b-end", "21:30"); await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(300); if (await p.locator('#sheet [data-act="save-break"]').count()) await p.click('#sheet [data-act="save-break"]'); }
      else { const b = p.locator(how === "del" ? '#sheet [data-act="brk-del"]' : '#sheet [data-act="del-breaks"]').first(); await b.click(); await p.waitForTimeout(700); await b.click(); }
      await p.waitForTimeout(1800);
      const r = await p.evaluate((nm) => ({ b: ([...document.querySelectorAll("#main .bgrp")].filter((g) => g.querySelector(".bnames").innerText.includes(nm)).map((g) => (g.querySelector(".bchip b") || {}).textContent)[0] || "").slice(0, 5), m: document.body.innerText }), A.name);
      check(String((db.breaks.find((b) => b.id === ids[0]) || {}).start_time).slice(0, 5) === "22:00", "the server keeps it");
      check(r.b === "22:00", how + ": the screen shows it as it is: " + r.b); check(/icazəniz yoxdur/.test(r.m), how + ": and says so");
      check(!s.errors.length, s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
