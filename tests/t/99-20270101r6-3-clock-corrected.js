// 01.01.2027: a phone whose battery ran out starts in the year 2020 and sets its clock right a little later, the app already open: the «last
// use» written in between looked seven years old — «7 gün istifadə olunmadığı üçün hesabdan çıxış edildi», the unsaved booking wiped (1). A clock
// a day behind corrected while the app is open: the calendar went to tomorrow for up to 10 minutes (2). Seven real days still sign out (3).
const L = require("../lib"), { check } = L, fs = require("fs"), path = require("path");
module.exports = async () => {
  const REAL = Date.parse("2027-02-11T09:00:00Z"), ver = /APP_VERSION="(\d+)"/.exec(fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8"))[1], bad = [];
  for (const [n, clock] of [[1, "2020-01-01T09:00:00Z"], [2, "2027-02-10T09:00:00Z"]]) {
    const db = L.seed(), at = "2027-02-10T08:00:00+00:00"; Object.assign(db.appts[0], { date: "2027-02-11", created_at: at, updated_at: at });
    const s = await L.open(L.AGENT, { db, rt: true, clock });
    try {
      const p = s.page; let t0 = REAL; await s.context.unroute("**/version.txt*"); await s.context.route("**/version.txt*", (r) => r.fulfill({ status: 200, headers: { date: new Date(t0).toUTCString() }, body: ver }));
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(2500);
      const day = () => p.evaluate(() => (document.querySelector("#top .daynav .label") || { getAttribute() { return "no calendar"; } }).getAttribute("data-d"));
      check(await day() === "2027-02-11", n + ": the right day by the server's clock: " + await day());
      await p.evaluate((u) => localStorage.setItem("ruqya.draft.v1", JSON.stringify([{ k: "k1", u, t: Date.now(), id: null, orig: null, nid: null, r: 0, w: 0, v: { name: "Qaralama", phone: "0502223344", note: "", date: "2027-02-12", time: "12:00", readerId: "" } }])), L.AGENT);
      for (let i = 0; i < 2; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(200); }   // not at the minute of the usual version check
      t0 = REAL + 180000; await p.clock.setSystemTime(t0); for (let i = 0; i < 2; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(700); }
      const st = await p.evaluate(() => ({ login: !!document.getElementById("l-mail"), draft: /Qaralama/.test(document.body.innerText) }));
      if (st.login) bad.push(n + ": signed out"); if (!st.draft) bad.push(n + ": the unsaved booking is gone"); if (!st.login && await day() !== "2027-02-11") bad.push(n + ": the day is " + await day());
      if (n === 2) { await p.evaluate(() => localStorage.setItem("ruqya.seen", String(Date.now() - 8 * 864e5))); await p.clock.fastForward(60000); await p.waitForTimeout(700); check(await p.locator("#l-mail").count(), "(3) seven days without use still sign out"); }
      check(!s.errors.length, n + ": page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
  check(!bad.length, bad.join("; "));
};
