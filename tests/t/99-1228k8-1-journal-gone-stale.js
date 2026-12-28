// The journal was open while another phone deleted a booking: after a new choice of filters the list showed the deletion, but the older
// lines of the same booking still looked as if it stood (the answer of the first load was kept). And the other way round for a restored one.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const db = L.seed(), live = db.appts[0], a = Object.assign({}, live, { id: L.uuid(), name: "Sonra Silinən", date: L.bakuToday(3) }), b = Object.assign({}, live, { id: L.uuid(), name: "Sonra Qaytarılan", date: L.bakuToday(4) });
  const h = (n) => new Date(Date.now() - n * 60e3).toISOString(), line = (id, op, o, n, ago) => ({ id, at: h(ago), uid: L.AGENT, tbl: "appts", op, row_id: (o || n).id, old: o, new: n });
  db.appts.push(a); db.audit_log = [line(3, "DELETE", b, null, 30), line(2, "INSERT", null, b, 50), line(1, "INSERT", null, a, 60)];
  const s = await L.open(L.OWNER, { db });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="audit"]'); await p.locator("#au-list .log").nth(2).waitFor(); await p.waitForTimeout(1500);
    const row = (n) => p.evaluate((n) => [...document.querySelectorAll("#au-list .log")].map((x) => x.innerText.replace(/\s+/g, " ")).filter((t) => t.includes(n) && /Yeni qəbul/.test(t)).join("|"), n);
    check(!/sonradan silinib/.test(await row(a.name)) && /sonradan silinib/.test(await row(b.name)), "first load: " + await row(a.name) + " / " + await row(b.name));
    db.appts = db.appts.filter((x) => x.id !== a.id); db.appts.push(b); db.audit_log.unshift(line(5, "INSERT", null, b, 1), line(4, "DELETE", a, null, 2));
    await p.click('[data-act="audit-f"][data-id="INSERT"]'); await p.waitForTimeout(2000);
    check(/sonradan silinib/.test(await row(a.name)), "deleted meanwhile, the line does not say so: " + await row(a.name));
    check((await row(b.name)) && !/sonradan silinib/.test(await row(b.name)), "restored meanwhile, still said to be deleted: " + await row(b.name));
    check(!s.errors.length, s.errors.join("; "));
  } finally { await s.close(); }
};
