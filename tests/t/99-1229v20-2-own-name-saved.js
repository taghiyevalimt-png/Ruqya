// 29.12.2026 (found by a random walk): «Ayarlar → Hesab → Dəyiş → Yadda saxla» (a person's own name) had no test, and
// could not have one: the app sends an upsert with no on_conflict, PostgREST then merges on the primary key, but the
// fake server answered 409 «duplicate key» — in the tests the name was never saved. The name must reach the row, the
// role must stay, and no error may be shown or logged.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const [who, name] of [[L.AGENT, "Nurlana Q."], [L.OWNER, "Admin Bir"]]) {
    const db = L.seed(), role = db.staff.find((x) => x.id === who).role;
    const s = await L.open(who, { db, clock: L.bakuToday() + "T08:00:00Z" });
    try {
      const p = s.page; await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 });
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="acc"]');
      await p.click('#main [data-act="me"]'); await p.fill("#m-name", name); await p.click('#sheet [data-act="save-me"]');
      for (let i = 0; i < 40 && db.staff.find((x) => x.id === who).name !== name; i++) await p.waitForTimeout(100);
      const row = db.staff.filter((x) => x.id === who);
      check(row.length === 1 && row[0].name === name && row[0].role === role, "the name is saved and the role stays: " + JSON.stringify(row));
      await p.waitForTimeout(400);
      check((await p.textContent("#main")).includes(name), "the account shows the new name");
      check(!db.app_errors.length && !s.errors.length, "no error: " + JSON.stringify([db.app_errors, s.errors]).slice(0, 300));
    } finally { await s.close(); }
  }
};
