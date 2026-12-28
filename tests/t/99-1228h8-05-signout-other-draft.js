// One phone, two employees: a booking the first has not saved yet (his sign-in ran out) was thrown away when the second pressed «Çıxış».
// «Çıxış» removes only the own ones.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed() });
  try {
    const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.evaluate(([a, o]) => { const v = (n) => ({ place: "ofis", service: "Ruqya", readerId: "", dur: "60", date: "2027-01-05", time: "12:00", name: n, phone: "050 234 56 78", note: "", hold: "" });
      localStorage.setItem("ruqya.draft.v1", JSON.stringify([{ k: "ka", u: a, t: Date.now(), id: null, orig: null, nid: null, v: v("Agentin pasiyenti"), w: 0 }, { k: "ko", u: o, t: Date.now(), id: null, orig: null, nid: null, v: v("Adminin pasiyenti"), w: 0 }])); }, [L.AGENT, L.OWNER]);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.click('[data-act="logout"]'); await p.locator("#l-mail").waitFor(); await p.waitForTimeout(500);
    const l = await p.evaluate(() => JSON.parse(localStorage.getItem("ruqya.draft.v1") || "[]").map((d) => d.k));
    check(l.includes("ka"), "the other employee's unsaved booking is gone"); check(!l.includes("ko"), "the own one is removed at sign-out");
  } finally { await s.close(); }
};
