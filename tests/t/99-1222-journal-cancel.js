// 22.12: since 19.12 the server stamps cancelled_by / cancelled_at together with the status; the journal titled every
// cancelling «Qəbulu dəyişdi» and listed these raw columns. Now «Qəbulu ləğv etdi» etc. again, no raw columns.
const { open, check, OWNER, AGENT, R1, seed, uuid, bakuToday } = require("../lib");
module.exports = async () => {
  const db = seed(), t = bakuToday(), at = new Date().toISOString();
  const base = { name: "Vüsal", phone: "050 111 22 33", date: t, time: "14:00", reader_id: R1 };
  // exactly what ruqya_audit() writes since ruqya_cancel_mark (19.12) stamps cancelled_by / cancelled_at in the same update
  db.audit_log = [
    { id: 3, at, uid: AGENT, tbl: "appts", op: "UPDATE", row_id: uuid(), old: { ...base, status: "cancel", cancelled_by: AGENT, cancelled_at: at }, new: { ...base, status: "wait", cancelled_by: null, cancelled_at: null } },
    { id: 2, at, uid: AGENT, tbl: "appts", op: "UPDATE", row_id: uuid(), old: { ...base, status: "wait", cancelled_by: null, cancelled_at: null }, new: { ...base, status: "noshow", cancelled_by: AGENT, cancelled_at: at } },
    { id: 1, at, uid: AGENT, tbl: "appts", op: "UPDATE", row_id: uuid(), old: { ...base, status: "wait", cancelled_by: null, cancelled_at: null }, new: { ...base, status: "cancel", cancelled_by: AGENT, cancelled_at: at } },
  ];
  const s = await open(OWNER, { db });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1000);
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(250);
    await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(250);
    await p.click('#main [data-act="audit"]'); await p.locator("#sheet .log").first().waitFor();
    const L0 = await p.evaluate(() => [...document.querySelectorAll("#sheet .log")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
    check(/Ləğvi geri qaytardı/.test(L0[0]) && /«Gəlmədi» qeyd etdi/.test(L0[1]) && /Qəbulu ləğv etdi/.test(L0[2]), "titles: " + L0.map((x) => x.slice(0, 30)).join(" | "));
    check(!/cancelled_/.test(L0.join()), "raw column names");
  } finally { await s.close(); }
};
