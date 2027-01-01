// 01.01.2027 (round 8, helper 2): a name's tick taken off in «Kim neçə seans yazıb» —
//  1) «Ayrıca» (one person's line) gave «Nurlana» (not counted) the line of «Nurlana (2)», and «Nurlana (2)» was missing from the list;
//  2) the words still said «Ləğv» = «Cəmi» of «Ləğv olunanlar» and that Excel has the numbers of the screen, though the page now counts fewer.
const { open, check, seed, uuid, goSec, OWNER, AGENT, R1, R2 } = require("../lib");
module.exports = async () => {
  const clock = "2027-01-15T12:00:00Z", db = seed(), b = db.appts[0], A2 = uuid();
  db.staff.push({ ...db.staff.find((x) => x.id === AGENT), id: A2, name: "Nurlana (2)" }); db.appts = [];
  for (let i = 0; i < 9; i++) db.appts.push({ ...b, id: uuid(), duration: 30, reader_id: i % 2 ? R1 : R2, date: "2027-01-1" + (1 + i % 4), time: "1" + i + ":00", name: "P" + i, phone: "050234567" + i, status: i % 3 ? "wait" : "cancel", follow: 0, created_by: i < 6 ? AGENT : A2, created_at: "2027-01-10T06:00:00Z", updated_at: "2027-01-10T06:00:00Z" });
  for (const lang of ["az", "ru"]) {
    const s = await open(OWNER, { db: JSON.parse(JSON.stringify(db)), clock, lang }), p = s.page;
    try {
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.click('#tabs [data-tab="stats"]'); await goSec(p, "cweek"); await p.locator('#main [data-st^="sess-"]').waitFor();
      const ones = async () => { await p.click('#main [data-st^="sess-"] [data-act="st-copy-one"]'); await p.locator("#sheet .onerow").first().waitFor(); const n = await p.$$eval("#sheet .onerow span", (e) => e.map((x) => x.textContent)); return n; };
      const shut = async () => { await p.click('#sheet [data-act="close"]'); await p.locator("#sheet .onerow").first().waitFor({ state: "hidden" }); };
      const same = lang === "az" ? /siyahısında[^.]*«Cəmi» ilə eynidir/ : /равно «Итого»/, page = () => p.textContent("#main");
      const list = async () => { await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.locator("#main .pcweek").waitFor(); const nx = p.locator('#main [data-act="pc-week"][data-n="1"]'); if (await nx.isEnabled()) await nx.click(); await p.waitForTimeout(300); const t = await p.textContent("#main .cxwhy li"); await p.click('#tabs [data-tab="stats"]'); await p.locator('#main [data-st^="sess-"]').waitFor(); return t; };
      let n = await ones(); check(n.includes("Nurlana") && n.includes("Nurlana (2)"), "all on: both: " + n); await shut();
      check(same.test(await p.textContent("#main .rulesbox")), "all on: the rules say the two numbers are equal"); check(!/Nurlana/.test(await list()), "all on: the list says equal, no names");
      await p.click('#main [data-act="st-who"][data-id="' + AGENT + '"]'); await p.locator("#main .stoffbar").waitFor();
      n = await ones(); check(!n.includes("Nurlana") && n.includes("Nurlana (2)"), "«Ayrıca» without the one not counted, with «Nurlana (2)»: " + n); await shut();
      check(!same.test(await page()), "not said to be equal while it is not"); const xl = await p.$$eval("#main .rulesbox li", (e) => e.map((x) => x.textContent).filter((t) => /Excel/.test(t)).join());
      check(lang === "az" ? /hamı sayılır/.test(xl) : /считаются все/.test(xl), "Excel counts everybody: " + xl);
      const t = await list(); check(/Nurlana/.test(t) && (lang === "az" ? /az ola bilər/ : /может быть меньше/).test(t), "the list says who is not counted there: " + t);
      check(!s.errors.length, s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
