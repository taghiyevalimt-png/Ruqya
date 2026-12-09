// 10.12 00:21 (owner: «ещё раз ищи ошибки…»): «Kim boşdur» (🟢) knew nothing of İş qrafiki — a specialist off today,
// or before his hours, was «İndi boşdur» and could be booked «now» from there. Now: not working → «⚪ İndi işləmir»
// (with his hours or «İstirahət günü», no booking button); «free until» stops where his hours end.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), wd = ((new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7) + 1;
  for (const [utc, tag] of [["06:00", "10:00"], ["09:00", "13:00"]]) {
    const db = L.seed(); db.appts = [];
    db.app_settings = [{ id: "work", value: { r: { [L.R1]: { [wd]: ["12:00", "18:00"] }, [L.R2]: { [wd % 7 + 1]: ["10:00", "20:00"] } } } }];
    const s = await L.open(L.OWNER, { db, clock: t + "T" + utc + ":00Z", viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
      await p.click('#cal [data-act="free"]'); await p.locator("#sheet .freel").first().waitFor();
      const g = await p.evaluate(() => [...document.querySelectorAll("#sheet .freeb")].map((b) => ({ k: (b.className.match(/f-(\w+)/) || [])[1], name: b.querySelector("b").textContent, sub: b.querySelector("small").textContent, go: b.getAttribute("data-act") === "free-go" })));
      const ali = g.find((x) => x.name === "Əli"), ilk = g.find((x) => x.name === "İlkin");
      check(ilk && ilk.k === "off" && /İstirahət günü/.test(ilk.sub) && !ilk.go, tag + ": İlkin is off today — not «free»: " + JSON.stringify(ilk));
      if (tag === "10:00") check(ali && ali.k === "off" && /12:00–18:00/.test(ali.sub) && !ali.go, tag + ": Əli starts at 12:00 — not working yet: " + JSON.stringify(ali));
      else check(ali && ali.k === "free" && /18:00/.test(ali.sub) && ali.go, tag + ": Əli free until the end of his hours (18:00): " + JSON.stringify(ali));
      check(!s.errors.length, tag + ": no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
