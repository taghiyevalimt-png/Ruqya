// 30.11 (future errors): «Qeydiyyat» accepted only the mobile codes known today (010 050 051 055 060 070 077 099) and
// refused any other as «not a mobile number». Operators add codes (010 came in 2021, 099 in 2020): with a new one every
// registration of such a client would be refused until the app is changed. Now an unknown code is asked about once —
// a second tap on «Əlavə et» saves it; the known city codes (012 Baku, 018, 02x, 036) are still refused.
const { open, check, AGENT, seed } = require("../lib");
module.exports = async () => {
  for (const lang of ["", "ru"]) {
    const s = await open(AGENT, { db: seed(), lang });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="reg"]'); await p.locator("#reg-phone").waitFor();
      const err = async () => (await p.locator("#reg-err").isVisible()) ? (await p.textContent("#reg-err")) : "";
      const n0 = s.db.registrations.length;
      // a new operator code: asked once, saved on the second tap
      await p.fill("#reg-phone", "011 234 56 78"); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(700);   // 02.01.2027: a second tap within 0.45 s is the same double tap
      check(s.db.registrations.length === n0 && (lang ? /011.*ещё раз/i : /011.*bir də/i).test(await err()) && await p.inputValue("#reg-phone") === "011 234 56 78",
        lang + " an unknown code: asked, not saved yet, the number stays: " + await err());
      await p.click('[data-act="reg-add"]'); await p.waitForTimeout(500);
      const r = s.db.registrations.find((x) => /2345678$/.test(x.phone.replace(/\D/g, "")));
      check(r && r.phone === "011 234 56 78" && !(await err()), lang + " the second tap saves it: " + JSON.stringify(r) + " " + await err());
      // a changed number is asked about again
      await p.fill("#reg-phone", "056 111 22 33"); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(200);
      check(/056/.test(await err()) && !s.db.registrations.some((x) => /1112233$/.test(x.phone.replace(/\D/g, ""))), lang + " another unknown code is asked about again");
      // city numbers still refused, known mobile codes at once
      for (const v of ["012 444 55 66", "018 444 55 66", "022 444 55 66", "036 444 55 66"]) {
        await p.fill("#reg-phone", v); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(150);
        await p.click('[data-act="reg-add"]'); await p.waitForTimeout(150);
        check(!s.db.registrations.some((x) => /4445566$/.test(x.phone.replace(/\D/g, ""))) && /(mobil nömrə deyil|не мобильный)/.test(await err()), lang + " a city number is refused even on the second tap: " + v);
      }
      await p.fill("#reg-phone", "010 765 43 21"); await p.click('[data-act="reg-add"]'); await p.waitForTimeout(400);
      check(s.db.registrations.some((x) => x.phone === "010 765 43 21"), lang + " a known mobile code: saved at once");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
