// 18.12 (round 5, review of the night's round-4 changes):
// 1) the flex-gap check (html.nogap) ran in the body AFTER the database library (~200 KB): an old WebView (Chrome < 84,
//    iOS < 14.5) painted the splash while that script was still loading/parsing, without its spacing, and moved it a
//    moment later. It now runs in the first script of <head>, before anything is drawn.
// 2) html.nogap gives the same spacing as «gap» does — measured where a child's own margin adds to the gap: the booking
//    window's «Seans bitəndə …» line (style="margin:0" inline) touched the phone row above it (12 → 0 px), and three
//    other places were 4–6 px off.
// 3) the day's slide (.wa, element.animate) and its fallback (--din, no element.animate): quick repeated ‹ › leave
//    nothing behind (no class, no variable, no running animation, no inline transform), no page errors.
const L = require("../lib");
const { check } = L;
const CMP = () => {
  const desc = (el) => { const s = []; for (let i = 0; i < 3 && el && el !== document.body; i++) { s.unshift(el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : "")); el = el.parentElement; } return s.join(">"); };
  const kids = (el) => { const o = []; for (let c = el.firstElementChild; c; c = c.nextElementSibling) { const k = getComputedStyle(c); if (/absolute|fixed|sticky/.test(k.position) || k.display === "none") continue; const r = c.getBoundingClientRect(); if (r.width > 0 && r.height > 0) o.push(r); } return o; };
  const seps = (k) => { const o = []; for (let j = 1; j < k.length; j++) { const a = k[j - 1], b = k[j]; o.push(Math.round(Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom))); } return o; };
  const box = []; document.querySelectorAll("body *").forEach((el) => { const cs = getComputedStyle(el); if (!/flex/.test(cs.display)) return; const g = Math.max(parseFloat(cs.rowGap) || 0, parseFloat(cs.columnGap) || 0); if (!g) return; const k = kids(el); if (k.length > 1) box.push({ el, s: seps(k) }); });
  const h = document.documentElement, had = h.classList.contains("nogap"); h.classList.add("nogap");
  box.forEach((x) => { x.el.style.setProperty("row-gap", "0px", "important"); x.el.style.setProperty("column-gap", "0px", "important"); });
  const out = []; box.forEach((x) => { const s2 = seps(kids(x.el)); if (s2.length !== x.s.length) return; for (let i = 0; i < s2.length; i++) if (Math.abs(s2[i] - x.s[i]) >= 4) out.push(desc(x.el) + " #" + i + ": " + x.s[i] + "px → " + s2[i] + "px"); });
  if (!had) h.classList.remove("nogap"); box.forEach((x) => { x.el.style.removeProperty("row-gap"); x.el.style.removeProperty("column-gap"); });
  return out;
};
const SLIDE_LEFT = () => { const c = document.getElementById("cal"); return c ? { cls: c.className, din: c.style.getPropertyValue("--din"), tr: c.style.transform, op: c.style.opacity, anim: c.getAnimations ? c.getAnimations().length : 0 } : null; };
const slides = async (p, name, errors) => {
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 3; i++) { await p.click('#top [data-act="shift"][data-n="' + (k ? -1 : 1) + '"]'); await p.waitForTimeout(60); }
    await p.waitForTimeout(600);
    const r = await p.evaluate(SLIDE_LEFT);
    check(r && !/\b(inR|inL|wa|pg|pgout)\b/.test(r.cls) && !r.din && !r.tr && !r.op && !r.anim, name + ": quick ‹ › leave nothing behind on the calendar: " + JSON.stringify(r));
  }
  // a tab switch in the middle of a slide, and back
  await p.click('#top [data-act="shift"][data-n="1"]'); await p.waitForTimeout(40);
  await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(300); await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(600);
  const r = await p.evaluate(SLIDE_LEFT);
  check(r && !/\b(inR|inL|wa)\b/.test(r.cls) && !r.din && !r.tr && !r.anim, name + ": a tab switch mid-slide leaves nothing behind: " + JSON.stringify(r));
  check(!errors.length, name + ": no page errors: " + errors.join(" | "));
};
module.exports = async () => {
  const clock = L.bakuToday(0) + "T07:00:00Z";   // 11:00 in Baku: the seed's 10:00 booking is under way
  // 1) + 3b: an old WebView (no flex gap; no element.animate)
  const OLD = () => {
    const d = Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight");
    Object.defineProperty(Element.prototype, "scrollHeight", { configurable: true, get() { if (this.style && this.style.rowGap === "1px" && this.style.display === "flex") return 0; return d.get.call(this); } });
    try { Element.prototype.animate = undefined; } catch (e) {}
    window.__ngv = null;
    Object.defineProperty(window, "supabase", { configurable: true, get() { return undefined; }, set(v) {
      if (window.__ngv === null) window.__ngv = /\bnogap\b/.test(document.documentElement.className) && !!document.getElementById("splash");
      Object.defineProperty(window, "supabase", { value: v, writable: true, configurable: true, enumerable: true }); } });
  };
  let s = await L.open(L.OWNER, { db: L.seed(), init: [OLD, null], clock });
  try {
    const p = s.page; await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 }); await p.clock.fastForward(3500); await p.waitForTimeout(300);
    check(await p.evaluate(() => /\bnogap\b/.test(document.documentElement.className)), "1) a WebView without flex gap is marked nogap");
    check(await p.evaluate(() => window.__ngv) === true, "1) …already while the database library loads, with the splash on the screen (was marked only after it): " + await p.evaluate(() => window.__ngv));
    check(await p.evaluate(() => typeof window.supabase === "object" && !!window.supabase.createClient), "the library itself is there");
    await slides(p, "3) without element.animate", s.errors);
  } finally { await s.close(); }
  // 2) + 3a: a current browser
  s = await L.open(L.OWNER, { db: L.seed(), clock });
  try {
    const p = s.page; await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 }); await p.clock.fastForward(3500); await p.waitForTimeout(300);
    check(await p.evaluate(() => !/\bnogap\b/.test(document.documentElement.className)), "a browser with flex gap is not marked nogap");
    const bad = [], seen = new Set();
    const look = async (n) => { await p.waitForTimeout(350); (await p.evaluate(CMP)).forEach((x) => { if (!seen.has(x)) { seen.add(x); bad.push(n + ": " + x); } }); };
    const shut = async () => { for (let i = 0; i < 3 && await p.evaluate(() => !document.getElementById("overlay").hidden); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(250); } };
    await look("day");
    await p.locator("#cal .ev").first().click(); await p.waitForSelector("#sheet .detail"); await look("booking window"); await shut();
    await p.click('#tabs [data-tab="stats"]'); await look("statistics");
    await p.click('#tabs [data-tab="patients"]'); await look("patients");
    await p.locator("#main [data-act=patient]").first().click(); await p.waitForTimeout(300); await look("patient card"); await shut();
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(400);
    check(!bad.length, "2) html.nogap gives the spacing «gap» gives (±3 px): " + bad.join(" | "));
    await slides(p, "3) element.animate", s.errors);
  } finally { await s.close(); }
};
