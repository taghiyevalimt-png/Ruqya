// 08.12 (owner, queue item 20): «Mütəxəssislər» in Ayarlar only for admins. For an agent or a specialist it was a list
// of names without buttons, opened first; now Ayarlar opens on its first useful section (Fasilələr), also when
// «Mütəxəssislər» was the last section kept on the phone. Admins keep it (names, Rəng, Dəyiş, Mütəxəssis əlavə et).
const { open, check, OWNER, AGENT, SPEC, seed } = require("../lib");
module.exports = async () => {
  for (const [who, adm] of [[OWNER, true], [AGENT, false], [SPEC, false]]) {
    for (const lang of ["", "ru"]) {
      const s = await open(who, { db: seed(), lang, init: [() => { try { if (!sessionStorage.getItem("o")) { sessionStorage.setItem("o", "1"); localStorage.setItem("ruqya.setsec", "spec"); } } catch (e) {} }, null] });
      try {
        const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
        await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500);
        const r = await p.evaluate(() => ({ secs: [...document.querySelectorAll('#top [data-act="set-sec"]')].map((b) => b.dataset.id + (b.getAttribute("aria-pressed") === "true" ? "*" : "")), add: !!document.querySelector('[data-act="new-reader"]') }));
        if (adm) check(r.secs[0] === "spec*" && r.add, who + lang + ": the admin opens on Mütəxəssislər: " + JSON.stringify(r));
        else check(!r.secs.some((x) => /^spec/.test(x)) && r.secs[0] === "breaks*", who + lang + ": no Mütəxəssislər, opens on Fasilələr: " + JSON.stringify(r));
        check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
      } finally { await s.close(); }
    }
  }
};
