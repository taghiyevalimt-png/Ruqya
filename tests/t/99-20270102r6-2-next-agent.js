// 02.01.2027 (round 10): what no test noticed when it was broken on purpose: after «Çıxış» the next agent on this phone gets neither the first one's own
// patients of the years before the loaded weeks (they went into his phone's contacts) nor his search; a right on the breaks of a specialist already taken
// off the list does not take «Hamısı» away from the agents.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), A2 = L.uuid(), AR = L.uuid(), at = "2026-08-01T08:00:00Z"; db.staff.push({ id: A2, name: "Asiya", role: "agent", want: null, created_at: at, hide_stats: false });
  db.readers.push({ id: AR, name: "Zeyd", archived: true, created_at: at, color: null, price: 0, share: 0 }); db.app_settings = [{ id: "brk_grants", value: { r: { [AR]: [] } } }];
  const mk = (name, phone, by, date) => db.appts.push({ id: L.uuid(), reader_id: L.R1, date, time: "10:00", duration: 60, name, phone, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: by, created_at: at, updated_at: at });
  db.appts = []; mk("Köhnə Nurlana", "050 444 44 41", L.AGENT, "2026-08-05"); mk("Köhnə Asiya", "050 555 55 51", A2, "2026-08-06"); mk("Təzə Nurlana", "050 222 22 21", L.AGENT, "2027-01-05"); mk("Təzə Asiya", "050 333 33 31", A2, "2027-01-05");
  const s = await L.open(A2, { db, clock: "2027-01-06T10:00:00Z", init: [() => { window.__c = []; window.RuqyaApp = { importContacts: (j) => { window.__c.push(j); return true; }, setWidgetData: () => {}, version: () => 3 }; }] }), p = s.page; p.setDefaultTimeout(20000);
  try {
    await p.locator("#tabs:not([hidden])").waitFor(); await p.clock.runFor(4000);
    const tap = async (q) => { await p.locator(q).first().click(); await p.clock.runFor(900); await p.waitForTimeout(150); };
    const all = async () => { await tap('#tabs [data-tab="patients"]'); await p.clock.runFor(1500); await p.waitForTimeout(400); const b = '[data-act="contacts-all"]'; await tap(b); await tap(b); return p.evaluate(() => JSON.parse(window.__c.pop() || "[]").map((r) => r[0]).sort().join(", ")); };
    const one = await all(); check(one === "Köhnə Asiya, Təzə Asiya", "(the first agent's own patients: " + one + ")");
    await tap('#tabs [data-tab="readers"]'); await tap('#top [data-act="set-sec"][data-id="breaks"]'); await tap('#main [data-act="new-break"]');
    check(await p.locator('#sheet [data-act="b-who"][data-id=""]').count() === 1, "«Hamısı» is offered to an agent"); await tap('#sheet [data-act="close"]');
    await tap('#tabs [data-tab="patients"]'); await p.fill("#q", "Təzə Asi"); await p.clock.runFor(900);
    await tap('#tabs [data-tab="readers"]'); await tap('[data-act="set-sec"][data-id="acc"]'); await tap('[data-act="logout"]'); await p.locator("#l-mail").waitFor();
    await p.fill("#l-mail", "agent@x.az"); await p.fill("#l-pass", "test-only"); await tap('[data-act="login"]'); await p.locator("#tabs:not([hidden])").waitFor(); await p.clock.runFor(4000); await p.waitForTimeout(500);
    await tap('#tabs [data-tab="patients"]'); check(await p.inputValue("#q") === "", "the search of the first one is gone: " + await p.inputValue("#q"));
    const two = await all(); check(two === "Köhnə Nurlana, Təzə Nurlana", "the next agent gets only his own: " + two);
    check(!s.errors.length, "page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
