// 02.01.2027 (round 10, helper 1): the second touch of a double tap was kept from our buttons but not from the form's own ticks: «+ Yaz» tapped
// twice opened a new booking with «Onlayn» chosen instead of «Ofis», an empty hour tapped twice — with «⏳ Rezerv» ticked, without a word (the
// booking was then written as an online one, or as a reserve that runs out). A later tap on the tick still counts; so does the keyboard.
const { open, check, seed, AGENT } = require("../lib");
module.exports = async () => {
  const db = seed(), day = "2027-01-20"; Object.assign(db.appts[0], { date: day, time: "20:00" });
  const s = await open(AGENT, { db, clock: day + "T03:30:00Z", viewport: { width: 390, height: 760 } });
  try {
    const p = s.page, bad = []; p.setDefaultTimeout(20000); await p.locator("#tabs:not([hidden])").waitFor(); await p.locator("#cal .ev").first().waitFor(); await p.waitForTimeout(800);
    const shut = async () => { await p.evaluate(() => { const c = document.querySelector('#sheet [data-act="close"]'); if (c && !document.getElementById("overlay").hidden) c.click(); }); await p.waitForTimeout(700); };
    const changed = () => p.evaluate(() => [].filter.call(document.querySelectorAll("#sheet input[type=checkbox],#sheet input[type=radio]"), (e) => e.checked && !e.defaultChecked).map((e) => e.id || e.value).join());
    // the first touch opens the window; the second (280 ms later by the touch's own time) falls on the tick `q` standing at the same place
    const two = (from, q) => p.evaluate(([from, q]) => new Promise((res) => {
      const t0 = performance.now(), hit = (t, x, y, d) => { const ev = new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y }); Object.defineProperty(ev, "timeStamp", { value: t0 + d }); t.dispatchEvent(ev); };
      hit(document.querySelector(from), 200, 400, 0); let n = 0; const w = () => { const e = document.querySelector("#sheet " + q); if (!e) return ++n < 100 ? setTimeout(w, 40) : res("no " + q); hit(e, 204, 403, 280); res(""); }; setTimeout(w, 40);
    }), [from, q]);
    for (const [from, q] of [["#fab", 'input[name="f-place"][value="onlayn"]'], ["#fab", 'input[name="f-service"][value="Hicama"]'], ["#cal .col", "#f-hold"], ["#cal .col", "label.chkrow"]]) {
      check((await two(from, q)) === "", "the window has " + q); await p.waitForTimeout(200);
      const c = await changed(); if (c) bad.push(from + " twice → " + c); await p.waitForTimeout(500);
      if (q === "#f-hold" && !bad.length) { await p.click("#f-hold"); check(await p.isChecked("#f-hold"), "a later tap ticks it"); await p.focus("#f-hold"); await p.keyboard.press("Space"); check(!(await p.isChecked("#f-hold")), "the keyboard takes it off at once"); }
      await shut(); }
    check(!bad.length, "the second touch changed the form: " + bad.join("; ")); check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
