// 28.12: «Çıxış» of one person removed the unsaved bookings of everybody who uses this phone — also of the colleague who had been
// told «yazdığınız qəbul itməyib» — and the one still on its way to the server. Only the own unsaved ones go.
const L = require("../lib"), { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER);
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
    const v = (name) => ({ place: "ofis", service: "Ruqya", readerId: L.R1, dur: "90", date: L.bakuToday(2), time: "12:00", name, phone: "050 234 56 78", note: "", hold: "" });
    await p.evaluate(([a, b, x, y]) => localStorage.setItem("ruqya.draft.v1", JSON.stringify([{ k: "k-a", u: a, t: Date.now(), id: null, nid: null, v: x, w: 0 }, { k: "k-b", u: b, t: Date.now(), id: null, nid: null, v: y, w: 0 }])), [L.AGENT, L.OWNER, v("Agentin Pasiyenti"), v("Adminin Pasiyenti")]);
    // a booking on its way: the server is slow
    let gate; const wait = new Promise((r) => { gate = r; });
    await s.context.route(/rest\/v1\/appts\?.*on_conflict/, async (r) => { if (r.request().method() === "POST") await wait; return r.abort("connectionreset"); });
    await p.click("#fab"); await p.locator("#f-phone").waitFor(); await p.selectOption("#f-reader", L.R2); await p.fill("#f-name", "Yolda Olan"); await p.fill("#f-phone", "055 234 56 78"); await p.fill("#f-date", L.bakuToday(3)); await p.fill("#f-time", "14:00");
    await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(700);
    await p.click('#tabs [data-tab="readers"]'); await p.click('[data-act="set-sec"][data-id="acc"]'); await p.click('[data-act="logout"]'); await p.locator("#l-mail").waitFor({ timeout: 10000 });
    gate(); await p.waitForTimeout(1200);
    const names = await p.evaluate(() => (JSON.parse(localStorage.getItem("ruqya.draft.v1") || "[]")).map((d) => d.v.name));
    check(names.includes("Agentin Pasiyenti"), "the colleague's unsaved booking stays: " + names);
    check(!names.includes("Adminin Pasiyenti"), "the own old one goes with the sign-out: " + names);
    check(names.includes("Yolda Olan"), "the booking whose saving was cut off is not lost: " + names);
    check(!s.errors.length, "page errors: " + s.errors.join(" ; "));
  } finally { await s.close(); }
};
