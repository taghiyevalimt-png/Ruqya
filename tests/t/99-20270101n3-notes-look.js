// 01.01.2027 (owner: «шрифт должен быть хорошим, читаемым, а не маленьким»): how «Qeydlər» looks and reads. Big letters, Arabic bigger still, every
// line and every piece of a mixed line in its own order; names not broken inside a word on a 320 px phone; with the keyboard open the line being
// written and the messages stay above «Yadda saxla» (Android: the page is shorter; iPhone: only the visual viewport is); «no emoji» is really said.
const { open, check, seed, SPEC, uuid } = require("../lib");
const AY = "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ";
// an iPhone's visualViewport: the test makes it shorter, the page stays as it is
const VV = () => { const v = new EventTarget(); v.width = innerWidth; v.height = innerHeight; v.offsetTop = 0; v.offsetLeft = 0; v.scale = 1; Object.defineProperty(window, "visualViewport", { value: v, configurable: true }); window.__kb = (h) => { v.height = h; v.dispatchEvent(new Event("resize")); }; };
module.exports = async () => {
  const mk = () => { const db = seed(), now = new Date().toISOString(), f = uuid(), b = { owner: SPEC, created_at: now, updated_at: now };
    db.note_folders.push({ id: f, name: "Gözdəymə", ...b }, { id: uuid(), name: "Xəstəlik və ağrı zamanı oxunan ayələr və dualar siyahısı uzn", ...b });
    db.notes.push({ id: uuid(), folder_id: f, title: "Kürsi", body: "Ayətəl-Kürsi (255), 3 dəfə oxunur:\n" + AY + "\n\nAzərbaycanca tərcümə: Allah — Ondan başqa ilah yoxdur.\nبِسْمِ اللَّهِ — 7 dəfə\n3 dəfə: قُلْ هُوَ اللَّهُ أَحَدٌ sonra üfür\n" + "Uzun qeydin sətri\n".repeat(25), ...b }, { id: uuid(), folder_id: f, title: "آية", body: AY, ...b }); return db; };
  const start = async (p) => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="notes"]'); await p.locator(".ntcard").first().waitFor(); };
  const go = (p, n) => p.locator(".ntcard", { hasText: n }).first().click();
  const fit = (p) => p.evaluate(() => { const t = document.querySelector("#nt-body"), r = t.getBoundingClientRect(), s = document.querySelector("#sheet").getBoundingClientRect(), b = document.querySelector('[data-act="nt-save"]').getBoundingClientRect(), bar = document.querySelector("#sheet .sticky-save").getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height, sheet: s.top, save: b.bottom, bar: bar.top, end: t.scrollTop + t.clientHeight >= t.scrollHeight - 26 }; });
  const s = await open(SPEC, { db: mk(), lang: "ru", viewport: { width: 320, height: 568 }, touch: true });
  try {
    const p = s.page; await start(p);
    await p.evaluate(() => document.documentElement.classList.add("nogap"));   // an old WebView: the row's parts stay level
    check(await p.evaluate(() => { const c = document.querySelector(".ntcard"), m = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }; return [...c.children].every((e) => Math.abs(m(e) - m(c)) < 2); }), "without flex gap the folder's picture, name and arrow are level");
    await p.evaluate(() => document.documentElement.classList.remove("nogap"));
    await go(p, "Gözdəymə"); await p.waitForTimeout(400);
    const hd = await p.evaluate(() => { const h = document.querySelector("#top h1"), r = document.createRange(); r.selectNodeContents(h); return { lines: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, over: h.scrollWidth > h.clientWidth + 1, b: [...document.querySelectorAll("#top .nthead button")].map((b) => { const q = b.getBoundingClientRect(); return Math.min(q.width, q.height); }) }; });
    check(hd.lines === 1 && !hd.over && hd.b.length === 2 && hd.b.every((x) => x >= 44), "320 px, ru: «Gözdəymə» is not broken inside the word, the buttons are for a finger: " + JSON.stringify(hd));
    await go(p, "Kürsi"); await p.waitForTimeout(450);
    const rd = await p.evaluate(() => { const P = [...document.querySelectorAll(".nttext p:not(.nte)")], fs = (e) => parseFloat(getComputedStyle(e).fontSize), x = (el, w) => { const tw = document.createTreeWalker(el, 4); let n; while ((n = tw.nextNode())) { const i = n.nodeValue.indexOf(w); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length); return r.getBoundingClientRect().left; } } return NaN; };
      return { size: fs(P[0]), ar: fs(P[1].querySelector(".ntar")), dirs: P.slice(0, 5).map((e) => getComputedStyle(e).direction), seven: x(P[3], "7"), defe: x(P[3], "dəfə"), bis: x(P[3], "بِسْمِ"), sonra: x(P[4], "sonra"), three: x(P[4], "3"), wide: document.querySelector("#sheet").scrollWidth <= 320 }; });
    check(rd.size >= 20 && rd.ar >= 27, "big letters, Arabic bigger: " + JSON.stringify(rd));
    check(rd.dirs.join() === "ltr,rtl,ltr,rtl,ltr" && rd.seven < rd.defe && rd.defe < rd.bis && rd.three < 60 && rd.wide, "directions; «7 dəfə» after an ayah is not turned into «dəfə 7»: " + JSON.stringify(rd));
    await p.click('[data-act="nt-edit"]'); await p.waitForTimeout(500);
    const bx = await p.locator("#nt-body").boundingBox(); await p.touchscreen.tap(bx.x + 60, bx.y + 30); await p.waitForTimeout(400);
    check(await p.evaluate(() => { const t = document.querySelector("#nt-body"); return document.activeElement === t && t.selectionEnd < 60; }), "the first tap puts the cursor where the finger is, not at the end of a long note");
    await p.setViewportSize({ width: 320, height: 420 }); await p.waitForTimeout(400); await p.evaluate(() => { const t = document.querySelector("#nt-body"); t.setSelectionRange(1e6, 1e6); }); await p.keyboard.type("\nson"); await p.waitForTimeout(200);
    let f = await fit(p); check(f.top >= f.sheet && f.bottom <= f.bar && f.h >= 80 && f.end && f.save <= 420, "keyboard open: the field and the line being written are above «Сохранить»: " + JSON.stringify(f));
    await p.keyboard.insertText("\u{1F600}"); await p.waitForTimeout(250);
    const em = await p.evaluate(() => { const e = document.querySelector("#nt-emo"), r = e.getBoundingClientRect(); return { t: e.textContent, top: r.top, b: r.bottom, h: r.height, save: document.querySelector('[data-act="nt-save"]').getBoundingClientRect().top, v: document.querySelector("#nt-body").value.slice(-3), fs: parseFloat(getComputedStyle(e).fontSize) }; });
    f = await fit(p); check(em.h > 10 && em.b <= em.save && em.v === "son" && em.fs >= 14 && f.bottom <= f.bar && f.end, "an emoji: taken out, said above the button, the field still whole: " + JSON.stringify([em, f]));
    await p.fill("#nt-title", ""); await p.click('[data-act="nt-save"]'); await p.waitForTimeout(300);
    check(await p.evaluate(() => { const e = document.querySelector("#nt-err").getBoundingClientRect(), t = document.querySelector("#nt-title"), r = t.getBoundingClientRect(), s = document.querySelector("#sheet").getBoundingClientRect(); return e.height > 10 && e.bottom < 420 && document.activeElement === t && r.top >= s.top && r.bottom < e.top; }), "no title: the words and the title field are both seen");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
  const i = await open(SPEC, { db: mk(), viewport: { width: 390, height: 844 }, init: [VV] });
  try {
    const p = i.page; await start(p); await go(p, "Gözdəymə"); await p.waitForTimeout(300); await go(p, "آية"); await p.waitForTimeout(400); await p.click('[data-act="nt-edit"]'); await p.waitForTimeout(500);
    check(await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#nt-body")).fontSize)) >= 26, "a note in Arabic is written in bigger letters");
    await p.click("#nt-body"); await p.evaluate(() => window.__kb(500)); await p.waitForTimeout(500);
    const f = await fit(p); check(f.sheet >= 0 && f.top >= f.sheet && f.bottom <= f.bar && f.save <= 500, "iPhone keyboard: the window is not pushed off the top, field and «Yadda saxla» above the keyboard: " + JSON.stringify(f));
    await p.evaluate(() => window.__kb(844)); await p.waitForTimeout(300); const g = await fit(p); check(g.h > 350 && g.save > 700, "the keyboard goes: the window is as before: " + JSON.stringify(g));
    check(!i.errors.length, "no page errors: " + i.errors.join("; "));
  } finally { await i.close(); }
};
