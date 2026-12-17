// 17.12 (three-way bug hunt, reviewer 1): there was ONE place for a draft. A booking that did not reach the server
// («Qəbul yadda saxlanmadı. Yazdıqlarınız itməyib: «Geri aç» basın») was wiped
//  A) by a second booking that failed too (its draft took the place), and
//  B) by the next booking that was SAVED (saving dropped «the» draft) —
// the first patient was then nowhere: not on the server, not on the phone. Now each form keeps its own draft: both are
// listed, «Geri aç» opens the right one, saving one leaves the other.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const d = L.bakuToday(7), dm = +d.slice(8, 10) + "." + d.slice(5, 7);
  const s = await L.open(L.AGENT, { db: L.seed(), viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const book = async (line) => { await p.click("#fab"); await p.locator("#f-line").waitFor(); await p.fill("#f-line", line); await p.waitForTimeout(200); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1500); };
    const boxes = () => p.evaluate(() => [...document.querySelectorAll(".draftbox p")].map((e) => e.textContent));
    const has = (n) => s.db.appts.some((a) => a.name === n);
    // A) two fail in a row
    s.ctl.offline = true;
    await book("Yusif 050 457 02 62 " + dm + " 19:30 Əli");
    await book("Nailə 055 486 99 47 " + dm + " 10:30 Əli");
    let b = await boxes();
    check(b.length === 2 && b.some((x) => /Yusif/.test(x)) && b.some((x) => /Nailə/.test(x)), "two failed bookings: both drafts are kept: " + JSON.stringify(b));
    // B) the line is back, a third booking is saved: the two drafts stay
    s.ctl.offline = false; await p.waitForTimeout(500);
    await book("Kamran 050 300 20 10 " + dm + " 14:00 Əli");
    b = await boxes();
    check(has("Kamran") && b.length === 2 && b.some((x) => /Yusif/.test(x)), "a booking saved meanwhile does not wipe the drafts: " + JSON.stringify(b));
    // «Geri aç» of Yusif opens Yusif; saving it removes only his draft
    await p.click('.draftbox:has-text("Yusif") [data-act="draft-open"]'); await p.waitForTimeout(500);
    check((await p.inputValue("#f-name")) === "Yusif" && (await p.inputValue("#f-time")).slice(0, 5) === "19:30", "«Geri aç» opens the right draft");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(1500);
    b = await boxes();
    check(has("Yusif") && s.db.appts.filter((a) => a.name === "Yusif").length === 1 && b.length === 1 && /Nailə/.test(b[0]), "saved: Yusif is on the server once, Nailə's draft is still there: " + JSON.stringify(b));
    const uid = await p.evaluate(() => JSON.parse(localStorage.getItem("ruqya.draft.v1"))[0].u);
    // «Sil» removes the one tapped
    await p.click('.draftbox:has-text("Nailə") [data-act="draft-drop"]'); await p.waitForTimeout(400);
    check((await boxes()).length === 0 && !has("Nailə"), "«Sil» removes that draft");
    // a draft kept by an older version (one object, no key) is still offered and opens
    await p.evaluate(([dd, u, r]) => { localStorage.setItem("ruqya.draft.v1", JSON.stringify({ u, t: Date.now(), id: null, orig: null, nid: null, v: { place: "ofis", service: "Ruqya", readerId: r, dur: "90", date: dd, time: "16:00", name: "Köhnə Qaralama", phone: "050 111 11 11", note: "" } })); }, [d, uid, L.R2]);
    await p.click('#tabs [data-tab="patients"]'); await p.click('#tabs [data-tab="day"]');
    await p.waitForTimeout(300);
    b = await boxes(); check(b.length === 1 && /Köhnə Qaralama/.test(b[0]), "an old-format draft is still shown: " + JSON.stringify(b));
    await p.click('.draftbox [data-act="draft-open"]'); await p.waitForTimeout(500);
    check((await p.inputValue("#f-name")) === "Köhnə Qaralama", "and opens");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
