// 01.01.2027: a broken item in the phone's copy of the notes, in the kept text of a note or in the typed statistics numbers (half-written
// storage) stopped the whole screen without internet; an empty item among the kept notes also broke saving and every sign-out. Now it is
// left out, the good ones stay (as 99-cache-bad for the bookings).
const L = require("../lib"), { check } = L;
module.exports = async () => {
  for (const who of [L.SPEC, L.OWNER]) {
    const s = await L.open(who, { rt: true });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(3500);
      await p.route("**/rest/v1/**", (r) => r.abort("internetdisconnected"));
      await p.evaluate((u) => { const c = JSON.parse(localStorage.getItem("ruqya.cache.v1")); c.s.statEdits = [null, { id: "x" }]; const put = () => { localStorage.setItem("ruqya.cache.v1", JSON.stringify(c)); localStorage.removeItem("ruqya.errlog");
        localStorage.setItem("ruqya.notes.v1", JSON.stringify({ u, f: [null, { id: "f1", n: "Gözdəymə" }], n: [null, { id: "n0", f: "f1", t: null, b: null }, { id: "n1", f: "f1", t: "Yaxşı qeyd", b: "mətn", u: "1" }] }));
        localStorage.setItem("ruqya.ndraft.v1", JSON.stringify([null, 5, { u, k: 7 }, { u, k: "k1", f: "f1", title: "Yarımçıq", body: "mətn 2" }])); }; put(); window.addEventListener("pagehide", put); }, who);
      await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
      const crash = () => p.evaluate(() => /göstərmək olmadı/.test(document.body.innerText) || JSON.parse(localStorage.getItem("ruqya.errlog") || "[]").map((x) => x.m).filter((m) => /Cannot read|not a function/.test(m)).join("; "));
      if (who === L.OWNER) { await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(700); check(!(await crash()), "statistics without internet: " + await crash()); }
      else {
        await p.click('#tabs [data-tab="notes"]'); await p.waitForTimeout(700); const t = await p.innerText("#main"); check(!(await crash()), "notes without internet: " + await crash());
        check(/Gözdəymə[\s\S]*1 qeyd/.test(t) && /Yarımçıq/.test(t), "the good folder, note and kept text stay: " + t.slice(0, 200));
        await p.click('[data-act="nt-ddrop"]'); await p.waitForTimeout(900); const b = p.locator('[data-act="nt-ddrop"]'); if (await b.count()) await b.click(); await p.waitForTimeout(400);
        check(!/Yarımçıq/.test(await p.innerText("#main")), "a kept text can be deleted"); check(!(await crash()), "deleting: " + await crash());
      }
      check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
    } finally { await s.close(); }
  }
};
