// 19.12 (c4, accessibility / readability for older staff, sunlight, narrow phones) — the fixes:
// 1) «Qum»: hints and secondary text (--muted #7A6150) were 3.9–4.4:1 on the cream cards — now ≥ 4.5:1 (WCAG AA);
// 2) Ayarlar → specialists on a 360 px phone in Russian: «График · Цвет · Изменить» squeezed the name to a letter or two
//    per line («Əl / i»); now the buttons move under the name, which keeps its longest word whole;
// 3) the buttons' spoken names begin with the word on the button and say whose they are («Rəng: Əli», not «Rəngi dəyiş»);
// 4) the date button of Qəbullar is named by the date it shows (the hint «Ayı aç, tarix seç» is its description, ▼ silent);
// 5) the day of the month window says its count in words («…, 1 qəbul»), not a bare «1»;
// 6) the wide statistics tables (scroll sideways) take keyboard focus;
// 7) «1 seans · …» on top of a booking is named by what it shows (it was «Pasiyentin kartı» only).
const L = require("../lib");
const { check } = L;
const ratio = (a, b) => { const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }; const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed(), lang: "ru", viewport: { width: 360, height: 760 },
    init: [() => { try { if (!sessionStorage.getItem("c4lk")) { localStorage.setItem("ruqya.look3", "sand"); sessionStorage.setItem("c4lk", "1"); } } catch (e) { /* storage off */ } }] });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // 1) the muted colour of «Qum» on both card surfaces
    const col = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement); const d = document.createElement("i"); document.body.appendChild(d); const rgb = (v) => { d.style.color = v; return getComputedStyle(d).color; }; const o = { muted: rgb(cs.getPropertyValue("--muted").trim()), s1: rgb(cs.getPropertyValue("--surface").trim()), s2: rgb(cs.getPropertyValue("--surface2").trim()), night: document.documentElement.classList.contains("night") }; d.remove(); return o; });
    check(!col.night, "the test runs in «Qum»");
    const r1 = ratio(col.muted, col.s1), r2 = ratio(col.muted, col.s2);
    check(r1 >= 4.5 && r2 >= 4.5, "Qum: secondary text ≥ 4.5:1 on the cards, got " + r1.toFixed(2) + " / " + r2.toFixed(2) + " (" + col.muted + ")");
    // 4) the date button
    const lab = await p.evaluate(() => { const b = document.querySelector('#top [data-act="month"]'); const cv = b && b.querySelector(".cv"); return b ? { al: b.getAttribute("aria-label"), title: b.getAttribute("title"), cv: cv ? cv.getAttribute("aria-hidden") : "none" } : null; });
    check(lab && !lab.al && /месяц/.test(lab.title || "") && lab.cv === "true", "date button: named by the date, hint as title, ▼ hidden: " + JSON.stringify(lab));
    // 5) the month window: a day with bookings says the count in words
    await p.click('#top [data-act="month"]'); await p.waitForTimeout(600);
    const mp = await p.evaluate(() => [...document.querySelectorAll('#sheet [data-act="m-pick"]')].filter((b) => (b.querySelector("i") || {}).textContent).map((b) => b.getAttribute("aria-label")));
    check(mp.length && mp.every((x) => /записей: \d/.test(x)), "month days with bookings say the count: " + mp.slice(0, 2).join(" | "));
    await p.keyboard.press("Escape"); await p.click('#sheet [data-act="close"]', { timeout: 600 }).catch(() => {}); await p.waitForTimeout(400);
    // 7) the patient glance on a booking
    await p.click("#cal .ev"); await p.waitForTimeout(700);
    const gl = await p.evaluate(() => { const b = document.querySelector("#sheet .pglance"); return b ? { al: b.getAttribute("aria-label"), title: b.getAttribute("title"), txt: b.textContent } : null; });
    check(gl && !gl.al && gl.title && /сеанс/.test(gl.txt), "glance: named by its text, «card» as title: " + JSON.stringify(gl));
    await p.keyboard.press("Escape"); await p.click('#sheet [data-act="close"]', { timeout: 600 }).catch(() => {}); await p.waitForTimeout(400);
    // 6) statistics tables
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(700);
    const hs = await p.evaluate(() => [...document.querySelectorAll("#main .hscroll")].map((x) => x.getAttribute("tabindex")));
    check(hs.length && hs.every((x) => x === "0"), "wide tables focusable: " + JSON.stringify(hs));
    // 2) + 3) Ayarlar → specialists at 360 px, Russian
    await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(700);
    const rows = await p.evaluate(() => [...document.querySelectorAll("#main .reader")].filter((r) => r.querySelector('[data-act="work"]')).map((r) => { const b = r.querySelector("b"), name = b.textContent; const lh = parseFloat(getComputedStyle(b).lineHeight) || 22; return { name, h: b.getBoundingClientRect().height, lh, right: Math.max.apply(null, [...r.querySelectorAll("button")].map((x) => x.getBoundingClientRect().right)), W: document.documentElement.clientWidth, labels: [...r.querySelectorAll("button")].map((x) => [x.textContent.trim(), x.getAttribute("aria-label") || ""]) }; }));
    check(rows.length >= 2, "specialist rows: " + rows.length);
    for (const r of rows) {
      check(r.h < r.lh * 1.6, "«" + r.name + "» on one line at 360 px ru, height " + r.h + " (line " + r.lh + ")");
      check(r.right <= r.W, "«" + r.name + "»: buttons inside the screen, right " + r.right + " > " + r.W);
      for (const [t, al] of r.labels) check(al.indexOf(t) === 0 && al.indexOf(r.name) > 0, "button «" + t + "» spoken as «" + al + "»");
    }
    check(!s.errors.length, "page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
