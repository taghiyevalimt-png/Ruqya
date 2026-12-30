// 30.12 (helper 2): one break of two specialists; an admin takes away the right for one of them and this phone has not heard of it yet.
// The server changes only the allowed row and answers without the other: that break looked deleted (moved) here and its time free.
const { open, check, AGENT, SPEC, seed, uuid, bakuToday } = require("../lib");
module.exports = async () => {
  const t = bakuToday(), now = new Date().toISOString();
  for (const how of ["del", "edit", "gone"]) {
    const db = seed(), sp = db.staff.find((x) => x.id === SPEC).name, r1 = db.readers.find((x) => x.name === sp), r2 = db.readers.find((x) => x.id !== r1.id && !x.archived);
    const B1 = uuid(), B2 = uuid(), b = (id, rid) => ({ id, title: "Namaz", start_time: "22:00", end_time: "22:30", reader_id: rid, days: null, date_from: t, date_to: t, skip: null, mday: null, created_at: now });
    db.breaks = [b(B1, r1.id), b(B2, r2.id)]; db.app_settings = [];
    const s = await open(AGENT, { db });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.locator("#cal .brk", { hasText: "Namaz" }).first().click(); await p.locator('#sheet [data-act="brk-del"]').waitFor();
      if (how === "gone") s.db.breaks = s.db.breaks.filter((x) => x.id !== B1);   // deleted on another phone: nothing to say
      else s.db.app_settings = [{ id: "brk_grants", value: { r: { [r1.id]: [] } }, updated_at: now }];
      if (how === "edit") { await p.click('#sheet [data-act="brk-edit"]'); await p.fill("#b-title", "Yemək"); for (let i = 0; i < 2; i++) if (await p.locator('#sheet [data-act="save-break"]').count()) { await p.click('#sheet [data-act="save-break"]'); await p.waitForTimeout(300); } }
      else { await p.click('#sheet [data-act="brk-del"]'); await p.waitForTimeout(300); await p.click('#sheet [data-act="brk-del"]'); }
      await p.waitForTimeout(2500);
      const here = (await p.evaluate(() => [...document.querySelectorAll("#cal .brk")].map((x) => (x.innerText.match(/Namaz|Yemək/) || ["?"])[0]))).sort().join(), there = s.db.breaks.map((x) => x.title).sort().join();
      check(here === there && (how === "gone" ? there === "" : s.db.breaks.some((x) => x.reader_id === r1.id && x.title === "Namaz")), how + ": the phone shows what the server has: " + here + " / " + there);
      const said = (await p.evaluate(() => document.body.innerText)).includes("Fasiləsini dəyişməyə icazəniz yoxdur: " + r1.name);
      check(said === (how !== "gone"), how + ": says whose break stayed: " + said);
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
