// 09.12 (owner): «на главном экране в календаре пусть не показывает отмененные сеансы, отмененные и так можно смотреть
// нажав на кнопку сверху «отмененные»» and «цифры сверху тоже удали… можно же просто нажать на 9 декабря».
// - the calendar draws no cancelled / not-come session and gives them no room (the others keep the whole column);
// - «Ləğv olunanlar» shows them at once — the same calendar, nothing drawn again;
// - no week strip under the date; the date itself opens the choice of a day;
// - an old iPhone (iOS below 16) gets the light motion, like an old Android.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(), t = L.bakuToday(), now = new Date().toISOString(); db.appts = [];
  const mk = (time, name, st) => db.appts.push({ id: L.uuid(), reader_id: L.R1, date: t, time, duration: 60, name, phone: "050 111 22 33", price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: true, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
  mk("10:00", "Gələn", "wait"); mk("10:00", "Ləğv Edən", "cancel"); mk("12:00", "Gəlməyən", "noshow");
  const s = await L.open(L.OWNER, { db, clock: t + "T05:30:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    const vis = () => p.evaluate(() => [...document.querySelectorAll("#cal .ev")].filter((e) => getComputedStyle(e).display !== "none").map((e) => ({ n: e.querySelector("b").textContent.trim(), w: Math.round(e.getBoundingClientRect().width) })));
    const col = await p.evaluate(() => Math.round(document.querySelector("#cal .col").getBoundingClientRect().width));
    const v0 = await vis();
    check(v0.length === 1 && v0[0].n === "Gələn" && v0[0].w >= col - 6, "only the session that stands, the whole column wide: " + JSON.stringify(v0) + " col " + col);
    check(!(await p.$("#top .wstrip")) && !(await p.$("#top .dsum")), "no week strip, no day line");
    await p.evaluate(() => { document.getElementById("cal").__mark = 1; document.querySelector('#main .calf [data-f="c"]').click(); }); await p.waitForTimeout(300);
    const v1 = await vis();
    check(v1.map((x) => x.n).sort().join() === ["Gələn", "Gəlməyən", "Ləğv Edən"].sort().join() && (await p.evaluate(() => document.getElementById("cal").__mark === 1)), "«Ləğv olunanlar»: the cancelled ones at once, the same calendar: " + JSON.stringify(v1));
    await p.evaluate(() => document.querySelector('#main .calf [data-f="c"]').click()); await p.waitForTimeout(300);
    check((await vis()).length === 1, "off again: hidden");
    // the date opens the choice of a day
    await p.click("#top .daynav .label"); await p.waitForTimeout(500);
    check(await p.evaluate(() => !!document.querySelector("#sheet") && !document.getElementById("overlay").hidden), "the date opens the choice of a day");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  const s2 = await L.open(L.OWNER, { db: L.seed(), init: [(u) => { Object.defineProperty(navigator, "userAgent", { get: () => u }); }, "Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1"] });
  try { await s2.page.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    check(await s2.page.evaluate(() => document.documentElement.classList.contains("lite")), "an iPhone on iOS 15: the light motion"); } finally { await s2.close(); }
};
