// 18.12 (c9, privacy): the error list (this phone's ruqya.errlog and the server's app_errors, read by admins) must not
// carry a patient's data. A refused save sent the server's details as they were — PostgreSQL says «Failing row contains
// (…the name, the phone, the note…)» for a check constraint and «Key (pkey)=(p<phone>|<name>)» for a unique one — and an
// uncaught error kept its message whole (a JSON parse error quotes the text). Now the values are cut out, the error stays
// readable (method, table, code, constraint, property names).
const { open, check, AGENT, seed, R1 } = require("../lib");
const BAD = /Zümrüd|999 ?88 ?76|9998876|qeyd-sirr/;
module.exports = async () => {
  const s = await open(AGENT, { db: seed(), clock: "2026-12-17T05:00:00Z" });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    await p.route("**/rest/v1/appts*", (r) => r.request().method() === "POST" ? r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({
      code: "23514", message: 'new row for relation "appts" violates check constraint "ruqya_appts_text"',
      details: "Failing row contains (6f1c, 2026-12-17, 14:30:00, Zümrüd, 050 999 88 76, qeyd-sirr (x), wait).", hint: null }) }) : r.fallback());
    await p.click('#tabs [data-tab="day"]'); await p.click("#fab"); await p.locator("#f-reader").waitFor();
    await p.selectOption("#f-reader", R1); await p.fill("#f-name", "Zümrüd"); await p.fill("#f-phone", "050 999 88 76"); await p.fill("#f-time", "14:30");
    await p.click('[data-act="save-appt"]'); await p.waitForTimeout(800);
    await p.evaluate(() => { const ev = (m) => window.dispatchEvent(new ErrorEvent("error", { error: new Error(m), message: m, filename: location.origin + "/index.html" }));
      ev('Unexpected token \'Z\', "Zümrüd 050 999 88 76" is not valid JSON');
      ev("duplicate key value violates unique constraint \"registrations_pkey_u\" Key (pkey)=(p0509998876|zümrüd) already exists.") });   // as the app's own uncaught errors
    await p.waitForTimeout(4500);   // the error list is sent 3 s after an error
    const sent = (s.db.app_errors || []).map((x) => x.m + " || " + x.s);
    check(sent.some((m) => /^DB POST appts 23514: new row for relation "appts" violates check constraint "ruqya_appts_text"/.test(m)), "the refusal is still in app_errors, readable: " + JSON.stringify(sent));
    check(sent.some((m) => /Failing row contains \(…\)/.test(m)), "the failing row is cut out: " + JSON.stringify(sent));
    check(sent.some((m) => /Unexpected token 'Z'/.test(m)) && sent.some((m) => /Key \(pkey\)=\(…\) already exists/.test(m)), "the uncaught errors are sent, readable: " + JSON.stringify(sent));
    check(sent.length >= 3 && !sent.some((m) => BAD.test(m)), "no name, phone or note in app_errors: " + JSON.stringify(sent));
    const local = await p.evaluate(() => localStorage.getItem("ruqya.errlog") || "");
    check(/ruqya_appts_text/.test(local) && !BAD.test(local), "nor in this phone's error list: " + local);
  } finally { await s.close(); }
};
