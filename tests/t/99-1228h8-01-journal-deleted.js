// The journal (23.12: a booking seen there could not be found in the calendar): the lines of a booking deleted later looked as if
// it still stood. Now they say that it was deleted, when and by whom — in both views, in the copied text and in the search; a
// booking that stands (also a restored one) says nothing. az / ru.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const lang of ["az", "ru"]) {
    const db = L.seed(), live = db.appts[0], old = Object.assign({}, live, { id: L.uuid(), name: "Silinmiş Biri", date: L.bakuToday(3) }), h = (n) => new Date(Date.now() - n * 3600e3).toISOString();
    const back = Object.assign({}, live, { id: L.uuid(), name: "Qaytarılan Biri", date: L.bakuToday(4) }); db.appts.push(back);
    const line = (id, op, o, n, ago, uid, x) => Object.assign({ id, at: h(ago), uid, tbl: "appts", op, row_id: (o || n).id, old: o, new: n }, x);
    db.audit_log = [line(9, "INSERT", null, back, 1, L.OWNER), line(8, "DELETE", back, null, 2, L.OWNER), line(7, "DELETE", old, null, 3, L.SPEC), line(6, "UPDATE", live, Object.assign({}, live, { note: "x" }), 4, L.AGENT),
      line(5, "UPDATE", Object.assign({}, old, { date: L.bakuToday(1) }), old, 5, L.AGENT, { moved: true }), line(4, "INSERT", null, back, 6, L.AGENT), line(3, "INSERT", null, old, 7, L.AGENT)];
    const s = await L.open(L.OWNER, { db, lang: lang === "ru" ? "ru" : "" });
    try {
      const p = s.page; p.setDefaultTimeout(15000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="staff"]'); await p.click('[data-act="audit"]'); await p.locator("#au-list .log").nth(6).waitFor(); await p.waitForTimeout(1500);
      const rows = () => p.evaluate(() => [...document.querySelectorAll("#au-list .log")].map((x) => x.innerText.replace(/\s+/g, " "))), t = await rows(), re = lang === "az" ? /Bu qəbul sonradan silinib: .*\d\d:\d\d — Əli/ : /Эта запись позже удалена: .*\d\d:\d\d — Əli/;
      [4, 6].forEach((i) => check(re.test(t[i]), lang + ": a line of the deleted booking does not say so: " + t[i]));
      [0, 1, 2, 3, 5].forEach((i) => check(!/sonradan silinib|позже удалена/.test(t[i]), lang + ": said of a booking that stands, or on the delete itself: " + t[i]));
      await p.fill("#au-q", lang === "az" ? "sonradan silinib" : "позже удалена"); await p.waitForTimeout(600); check((await rows()).length === 2, lang + ": found by the words");
      await p.click('[data-act="audit-mode"][data-id="moves"]'); await p.locator("#au-list .log.move").first().waitFor(); await p.waitForTimeout(1500);
      check((await rows()).some((x) => re.test(x)), lang + ": «Tarix və ad dəyişiklikləri»: " + (await rows()).join(" | "));
      check(!s.errors.length, s.errors.join("; "));
    } finally { await s.close(); }
  }
};
