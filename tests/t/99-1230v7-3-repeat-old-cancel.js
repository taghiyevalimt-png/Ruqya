// 30.12: «Yeni qəbul yaz» in the window of an old cancelled booking opened an empty form (no name, no number) when the patient was
// not among the loaded ones: older patients not read yet or not read at all (a weak line), or cancelled more than two years ago.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), b = db.appts[0], at = new Date(Date.now() - 800 * 864e5).toISOString();
  db.appts.push(Object.assign({}, b, { id: L.uuid(), reader_id: L.R1, date: L.bakuToday(-800), time: "10:00", status: "cancel", name: "Köhnə Pasiyent", phone: "050 234 56 78", created_at: at, updated_at: at }));
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]');
    await p.locator('#plist [data-act="view-appt"]', { hasText: "Köhnə Pasiyent" }).click(); await p.locator('#sheet [data-act="repeat"]').click(); await p.locator("#f-name").waitFor();
    check((await p.inputValue("#f-name")) === "Köhnə Pasiyent", "his name is in the form: " + (await p.inputValue("#f-name")));
    check((await p.inputValue("#f-phone")) === "050 234 56 78", "and his number: " + (await p.inputValue("#f-phone")));
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
