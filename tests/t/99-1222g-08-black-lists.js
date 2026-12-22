// 22.12: ⛔ stands before a blocked patient's name also in the lists people are called from: «Ləğv olunanlar», «Rezervlər»,
// «Təsdiq», «Qayıtmayanlar»; somebody else has no sign.
const { L, P1, ap, bl, start, sec } = require("../blk"), { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  const both = (o) => { db.appts.push(ap(o), ap(Object.assign({}, o, { id: L.uuid(), name: "Başqa Adam", phone: "055 999 88 77", reader_id: L.R1 }))); };
  both({ date: L.bakuToday(1), status: "wait" }); both({ date: L.bakuToday(-1), status: "cancel" });
  both({ date: L.bakuToday(6), status: "hold", hold_until: new Date(Date.now() + 2 * 864e5).toISOString() });
  db.blocked_phones = [bl({ phone: "050 777 66 55", name: "Köhnə Adam" }), bl({ phone: P1 })];
  db.appts.push(ap({ name: "Köhnə Adam", phone: "050 777 66 55", date: L.bakuToday(-100), created_at: new Date(Date.now() - 101 * 864e5).toISOString() }));
  const s = await start(L.AGENT, db);
  try {
    const p = s.page;
    for (const [id, name, free] of [["cancel", "Pis Pasiyent", "Başqa Adam"], ["hold", "Pis Pasiyent", "Başqa Adam"], ["conf", "Pis Pasiyent", "Başqa Adam"], ["lost", "Köhnə Adam", ""]]) {
      await sec(p, id); await p.waitForTimeout(900);
      const r = await p.evaluate(() => [...document.querySelectorAll("#plist .who b")].map((b) => b.textContent));
      const a = r.filter((x) => x.includes(name)), b = free ? r.filter((x) => x.includes(free)) : [];
      check(a.length && a.every((x) => x.includes("⛔")), id + ": the blocked one has the sign: " + JSON.stringify(r));
      check(!free || (b.length && b.every((x) => !x.includes("⛔"))), id + ": the other one has none: " + JSON.stringify(r));
    }
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
