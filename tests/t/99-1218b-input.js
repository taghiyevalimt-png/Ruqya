// 18.12 (round 5, input on old phones): a browser without a time / date picker (desktop Safari before 14.1, old
// Firefox) shows type=time / type=date as a plain text box. A time typed «9.30», «930», «9», «21 00» or a day typed
// «19.12.2026» was refused («Saatı seçmək vacibdir») — now it is read into 09:30 / 2026-12-19 when the field is left.
// The test turns every time / date field into a text box (as such a browser draws it), then types into it.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  // 19.12: the seed follows the real today — drop its bookings on the dates this test books, so they cannot clash
  const db = L.seed(); db.appts = db.appts.filter((a) => a.date !== "2026-12-19" && a.date !== "2026-12-20");
  const s = await L.open(L.OWNER, { db, clock: "2026-12-18T05:00:00Z", init: [() => {
    new MutationObserver(() => { document.querySelectorAll('input[type="time"],input[type="date"]').forEach((e) => { e.setAttribute("data-was", e.getAttribute("type")); e.setAttribute("type", "text"); }); })
      .observe(document, { childList: true, subtree: true });
    // such a browser keeps the attribute as written (type="time") while el.type is "text"
    const ga = Element.prototype.getAttribute; Element.prototype.getAttribute = function (n) { return n === "type" && this.hasAttribute("data-was") ? ga.call(this, "data-was") : ga.call(this, n); };
  }] });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    await p.click("#fab"); await p.waitForTimeout(600);
    const typeIn = async (id, v) => { await p.fill("#" + id, ""); await p.type("#" + id, v); await p.focus("#f-name"); await p.waitForTimeout(80); return p.inputValue("#" + id); };
    const T = { "9.30": "09:30", "930": "09:30", "9": "09:00", "21 00": "21:00", "09:30": "09:30", "2100": "21:00", "9:30 ": "09:30" };
    for (const k of Object.keys(T)) { const got = await typeIn("f-time", k); check(got === T[k], "time «" + k + "» → " + T[k] + ", got «" + got + "»"); }
    for (const b of ["25:00", "14,5", "9:75"]) { const bad = await typeIn("f-time", b); check(bad === b, "a wrong time is left as typed (the form says so): " + bad); }
    const D = { "19.12.2026": "2026-12-19", "19/12/2026": "2026-12-19", "9.1.27": "2027-01-09", "2026-12-20": "2026-12-20" };
    for (const k of Object.keys(D)) { const got = await typeIn("f-date", k); check(got === D[k], "date «" + k + "» → " + D[k] + ", got «" + got + "»"); }
    // a booking typed this way is saved
    await p.selectOption("#f-reader", L.R1); await p.waitForTimeout(150);
    await typeIn("f-date", "19.12.2026"); await typeIn("f-time", "10.30");
    await p.fill("#f-name", "Mətnsaat"); await p.fill("#f-phone", "050 333 44 55");
    const svc = await p.$('#sheet input[name="f-service"]'); if (svc && !(await p.$('#sheet input[name="f-service"]:checked'))) await svc.check();
    const pl = await p.$('#sheet input[name="f-place"]'); if (pl && !(await p.$('#sheet input[name="f-place"]:checked'))) await pl.check();
    for (let i = 0; i < 3; i++) { const b = await p.$('#sheet [data-act="save-appt"]'); if (!b) break; await b.click(); await p.waitForTimeout(700); }
    const row = s.db.appts.find((a) => a.name === "Mətnsaat");
    check(row && row.date === "2026-12-19" && String(row.time).slice(0, 5) === "10:30", "the booking is saved with 2026-12-19 10:30: " + JSON.stringify(row && [row.date, row.time]) + " " + (await p.evaluate(() => (document.getElementById("f-err") || {}).textContent || "")));
    // a long press on a button does not select its label; an open window does not hand its pull-down to the page
    const css = await p.evaluate(() => { const b = document.querySelector("#sheet button") || document.querySelector("button"), sh = document.body.appendChild(document.createElement("div")), cs = getComputedStyle(b);
      sh.className = "sheet"; const o = getComputedStyle(sh).overscrollBehaviorY; sh.remove(); return [cs.userSelect || cs.webkitUserSelect, o]; });
    check(css[0] === "none", "a button's label is not selectable: " + css[0]);
    check(css[1] === "contain", "the window keeps its pull-down: " + css[1]);
    await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(400);
    // the keyboard's «search» key on the patients' search hides the keyboard
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
    await p.focus("#q"); await p.keyboard.type("Mət"); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
    check(await p.evaluate(() => document.activeElement && document.activeElement.id !== "q"), "Enter in the search leaves the field (the keyboard goes away)");
    check(await p.inputValue("#q") === "Mət", "the search text stays");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
