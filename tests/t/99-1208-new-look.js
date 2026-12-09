// 08.12 (owner, queue items 23–33, approved mockup «Mərkəz — yeni görünüş»): one new look.
// - nothing on the screens written smaller than 14 px (only the bottom buttons' names, the ▼ sign, the lines in a calendar block (owner 08.12, «блоки поменьше») and — 09.12 Editorial — the weekday capitals over the date and in the week strip may be smaller);
// - a calendar block has a white card, a coloured left edge and the status (09.12 17:01: as an emoji mark again) (no specialist colour fill);
// - the time axis shows whole hours only;
// - the round + stands bottom-right above the bottom bar;
// - the lighter sand background; no big page titles;
// - in Statistika the PDF/Excel buttons are at the bottom (admin), «Yeni pasiyent» only for admins.
const { open, check, OWNER, AGENT, seed, goSec } = require("../lib");
const WORDS = ["Gözləyir", "Təsdiqləndi", "Oldu", "Ləğv", "Gəlmədi", "Satış edildi"];
function small() {
  const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.textContent.trim(), e = n.parentElement; if (!t || !e || e.closest("#tabs,script,style,[hidden],.vh,.cv,#cal .ev,.wstrip .wsw,.daynav .wk")) continue;
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    if (!r.width || !r.height || c.visibility === "hidden" || c.display === "none" || r.bottom < 0 || r.top > innerHeight) continue;
    let hid = false; for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a); if (s.display === "none" || s.opacity === "0" || (s.clip && s.clip !== "auto" && a.getBoundingClientRect().width <= 1)) { hid = true; break; } }
    if (hid) continue;
    const fs = parseFloat(c.fontSize); if (fs < 13.9) out.push(t.slice(0, 20) + "@" + fs);
  }
  return out;
}
module.exports = async () => {
  const s = await open(OWNER, { db: seed(), viewport: { width: 390, height: 800 }, init: [() => { try { if (!sessionStorage.getItem("lk")) { localStorage.setItem("ruqya.look2", "sand"); sessionStorage.setItem("lk", "1"); } } catch (e) {} }] });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    check(await p.evaluate(() => getComputedStyle(document.body).backgroundColor) === "rgb(241, 243, 248)", "the light look: pearl #F1F3F8 (09.12 Pearl; «Açıq» chosen)");
    const sm = await p.evaluate(small);
    check(!sm.length, "day: nothing under 14 px: " + sm.slice(0, 12).join(" | "));
    const ev = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => ({ v2: e.classList.contains("v2"), w: (e.querySelector(".stw") || { title: "Gözləyir" }).title || "", mk: (e.querySelector(".stw [aria-hidden]") || {}).textContent || "", bg: e.style.background || e.style.backgroundColor || "" })));
    check(ev.length > 0, "the day has blocks: " + ev.length);
    check(ev.every((e) => e.v2 && WORDS.indexOf(e.w.trim()) >= 0 && (e.w === "Gözləyir" || /[\u2705\u2717\u274c]/.test(e.mk)) && !e.bg), "each block: a card with the status as a mark (09.12 17:01: ✅ / ✅✅ / ✗ / ❌, the word for screen readers), no colour fill: " + JSON.stringify(ev.slice(0, 4)));
    check(!(await p.$(".axis span.hh")), "the axis: whole hours only");
    const g = await p.evaluate(() => { const f = document.getElementById("fab").getBoundingClientRect(), t = document.getElementById("tabs").getBoundingClientRect(); return { r: f.right, b: f.bottom, top: t.top }; });
    check(g.r > 390 * 0.8 && g.b <= g.top + 1, "the + bottom-right above the bar: " + JSON.stringify(g));
    check(await p.evaluate(() => [...document.querySelectorAll(".top h1")].every((h) => h.getBoundingClientRect().width <= 1)), "no big page title");
    // Statistika (admin): the PDF/Excel buttons after the tables, nothing small
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(800);
    for (const sec of ["today", "week", "reg"]) {
      await goSec(p, sec); await p.waitForTimeout(700);
      const o = await p.evaluate(() => { const x = document.querySelector("#main .xlsbot"), all = [...document.querySelectorAll("#main table, #main .pay")]; return { x: !!x, after: !!x && all.every((t) => t.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING), top: !!document.querySelector('#top [data-act="xls"], #top [data-act="pdf"]') }; });
      check(o.x && o.after && !o.top, sec + ": PDF/Excel at the bottom: " + JSON.stringify(o));
      const ss = await p.evaluate(small); check(!ss.length, sec + ": nothing under 14 px: " + ss.slice(0, 10).join(" | "));
    }
    await goSec(p, "week"); await p.waitForTimeout(600);
    check(!!(await p.$("#main .newret")), "admin: «Yeni pasiyent» shown");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // 320 px, Russian: the tile names fit a third of the card (ordinary letters, «Вернув-шиеся» with a hyphen)
  const r = await open(OWNER, { db: seed(), lang: "ru", viewport: { width: 320, height: 720 } });
  try {
    const p = r.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(800); await goSec(p, "week"); await p.waitForTimeout(700);
    const t = await p.evaluate(() => [...document.querySelectorAll("#main .todaysum span:not(.dlt)")].map((e) => { const c = e.closest(".todaysum > div") || e.parentElement; return { t: e.textContent, over: e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > c.getBoundingClientRect().right + 0.5, fs: parseFloat(getComputedStyle(e).fontSize) }; }));
    check(t.length >= 6 && t.every((x) => !x.over && x.fs >= 14), "ru 320: every tile name inside its tile at 14 px: " + JSON.stringify(t.filter((x) => x.over || x.fs < 14)));
    check(!r.errors.length, "no page errors: " + r.errors.join(" | "));
  } finally { await r.close(); }
  // an agent: no «Yeni pasiyent», no PDF/Excel
  const a = await open(AGENT, { db: seed(), viewport: { width: 390, height: 800 } });
  try {
    const p = a.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(800); await goSec(p, "week"); await p.waitForTimeout(700);
    check(!(await p.$("#main .newret")) && !(await p.$("#main .xlsbot")), "agent: no «Yeni pasiyent», no PDF/Excel");
    const sm = await p.evaluate(small); check(!sm.length, "agent week: nothing under 14 px: " + sm.slice(0, 10).join(" | "));
    check(!a.errors.length, "no page errors: " + a.errors.join(" | "));
  } finally { await a.close(); }
};
