// 18.12 (4): the oldest Android WebViews (Chrome 55-70, minSdk 21, WebView never updated). Newer browser features are
// taken away before the page's scripts run, and the app must still sign in, show the day, save a booking and open the
// statistics with no page error. Also: (1) without AbortController (Chrome < 66) a request that never gets an answer
// ends after 25 s as an error (it was waited for without end: an older month showed zeros as «no data», no error); (2) where flex «gap» is
// unknown (Chrome < 84, html.nogap) no flex row or column of the main screens loses its spacing; (3) the lines that use
// env() / max() have a plain value first (a WebView that does not know them dropped the whole line: the toast and the
// «Geri al» bar lost their place above the tabs, the save bar its padding).
const L = require("../lib");
const fs = require("fs"), path = require("path");
const { check } = L;
const STRIP = () => {
  const del = (o, k) => { try { delete o[k]; } catch (e) {} try { if (k in o) Object.defineProperty(o, k, { value: undefined, configurable: true, writable: true }); } catch (e) {} };
  ["AbortController", "AbortSignal", "IntersectionObserver", "ResizeObserver", "requestIdleCallback", "cancelIdleCallback", "structuredClone", "queueMicrotask",
   "BroadcastChannel", "visualViewport", "CompressionStream", "DecompressionStream", "WeakRef", "FinalizationRegistry"].forEach((k) => del(window, k));
  del(Promise.prototype, "finally"); del(Promise, "allSettled"); del(Promise, "any");
  ["flat", "flatMap", "at", "findLast", "findLastIndex"].forEach((k) => del(Array.prototype, k));
  ["padStart", "padEnd", "trimStart", "trimEnd", "matchAll", "replaceAll", "at"].forEach((k) => del(String.prototype, k));
  del(Object, "fromEntries"); del(Object, "hasOwn");
  ["locks", "clipboard", "share", "canShare", "deviceMemory"].forEach((k) => del(Navigator.prototype, k));
  try { del(Intl.DateTimeFormat.prototype, "formatToParts"); } catch (e) {}
  try { del(Crypto.prototype, "randomUUID"); } catch (e) {}
  ["toggleAttribute", "replaceChildren"].forEach((k) => del(Element.prototype, k));
  window.__stripped = typeof AbortController === "undefined" && !Promise.prototype.finally && !String.prototype.padStart && !window.requestIdleCallback;
};
// (2) every flex box with a gap on the screen: measured as it is, then as an old WebView draws it (html.nogap, flex gap 0)
const GAPS = () => {
  const desc = (el) => { const s = []; for (let i = 0; i < 3 && el && el !== document.body; i++) { s.unshift(el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : "")); el = el.parentElement; } return s.join(">"); };
  const kids = (el) => { const o = []; for (let c = el.firstElementChild; c; c = c.nextElementSibling) { const k = getComputedStyle(c); if (k.position === "absolute" || k.position === "fixed" || k.display === "none") continue; const r = c.getBoundingClientRect(); if (r.width > 0 && r.height > 0) o.push(r); } return o; };
  const minsep = (k) => { let m = 1e9; for (let j = 1; j < k.length; j++) { const a = k[j - 1], b = k[j]; m = Math.min(m, Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)); } return m; };
  const box = []; document.querySelectorAll("body *").forEach((el) => { const cs = getComputedStyle(el); if (!/flex/.test(cs.display)) return; const g = Math.max(parseFloat(cs.rowGap) || 0, parseFloat(cs.columnGap) || 0); if (!g) return; const k = kids(el); if (k.length > 1) box.push({ el, m: minsep(k) }); });
  const h = document.documentElement, had = h.classList.contains("nogap"); h.classList.add("nogap");
  box.forEach((x) => { x.el.style.setProperty("row-gap", "0px", "important"); x.el.style.setProperty("column-gap", "0px", "important"); });
  const bad = box.filter((x) => x.m >= 3 && minsep(kids(x.el)) < 1).map((x) => desc(x.el));
  if (!had) h.classList.remove("nogap"); box.forEach((x) => { x.el.style.removeProperty("row-gap"); x.el.style.removeProperty("column-gap"); });
  return { bad, n: box.length, had };
};
module.exports = async () => {
  const repo = path.join(__dirname, "..", ".."), html = fs.readFileSync(path.join(repo, "index.html"), "utf8");
  // (3) static: a plain value before every env()/max()/min()/clamp() line of the style sheet
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  const bad = [];
  css.replace(/([{;])\s*([a-z-]+)\s*:([^;{}]*\b(env|max|min|clamp)\([^;{}]*)/g, (all, pre, prop, val, fn, at) => {
    const before = css.slice(Math.max(0, css.lastIndexOf("{", at)), at + 1);
    if (!new RegExp("[{;]\\s*" + prop + "\\s*:(?![^;}]*\\b(env|max|min|clamp)\\()").test(before) && !/^padding-bottom$/.test(prop)) bad.push(prop + ":" + val.trim().slice(0, 50));
  });
  check(!bad.length, "CSS env()/min()/max()/clamp() without a plain value first (dropped by old WebViews): " + bad.join(" | "));

  const DAY = "2027-03-10", db = L.seed(); db.appts.forEach((a) => { a.date = DAY; });   // 31.12: a fixed day — two months back must exist (the first statistics month is November 2026)
  const s = await L.open(L.OWNER, { db, init: [STRIP], clock: DAY + "T06:00:00Z" });
  try {
    const p = s.page;
    check(await p.evaluate(() => window.__stripped), "the newer features were taken away before the app started");
    await p.waitForSelector("text=Test Pasiyent", { timeout: 15000 });
    await p.clock.fastForward(3500); await p.waitForTimeout(300);
    // a booking is saved
    await p.click("#fab"); await p.waitForSelector("#f-reader");
    await p.selectOption("#f-reader", { index: 1 }); await p.selectOption("#f-dur", "60");
    await p.fill("#f-time", "14:00"); await p.fill("#f-name", "Köhnə Telefon"); await p.fill("#f-phone", "050 222 33 44");
    await p.click('[data-act="save-appt"]');
    for (let i = 0; i < 20 && !s.db.appts.some((a) => a.name === "Köhnə Telefon"); i++) await p.waitForTimeout(150);
    check(s.db.appts.some((a) => a.name === "Köhnə Telefon"), "the booking was saved without AbortController, finally, padStart …");
    // statistics, patients, settings open
    for (const t of ["stats", "patients", "readers", "day"]) { await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(400); check(await p.evaluate(() => document.querySelector("#main").children.length > 0), t + " shows something"); }
    check(!s.errors.length, "no page errors with the old features only: " + s.errors.join(" | "));

    // (2) flex gap
    const gaps = [], seen = new Set(); let boxes = 0;
    const look = async (name) => { await p.waitForTimeout(300); const r = await p.evaluate(GAPS); boxes += r.n; check(!r.had, "a browser that knows flex gap is not marked nogap"); r.bad.forEach((b) => { if (!seen.has(b)) { seen.add(b); gaps.push(name + ": " + b); } }); };
    const shut = async () => { for (let i = 0; i < 3 && await p.evaluate(() => !document.getElementById("overlay").hidden); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(250); } };
    await look("day"); await p.click("#fab"); await p.waitForSelector("#f-reader"); await look("new booking"); await shut();
    await p.click('#tabs [data-tab="stats"]'); await look("statistics");
    for (const c of await p.$$eval('#top [data-act="st-sec"]', (x) => x.map((y) => y.dataset.id))) { await p.click('#top [data-act="st-sec"][data-id="' + c + '"]'); await look("statistics " + c); }
    await p.click('#tabs [data-tab="patients"]'); await look("patients");
    if (await p.locator("#main [data-act=patient]").count()) { await p.locator("#main [data-act=patient]").first().click(); await look("patient card"); await shut(); }
    await p.click('#tabs [data-tab="reg"]'); await look("registrations");
    await p.click('#tabs [data-tab="readers"]'); await look("settings");
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(300);
    check(boxes > 40, "flex boxes with a gap were measured: " + boxes);
    check(!gaps.length, "without flex gap (Chrome < 84) these lose all spacing: " + gaps.join(" | "));

    // (1) an older period whose data never comes: was shown as «no data» (zeros) for ever, with no error
    await p.route("**/rest/v1/**", (r) => { if (r.request().method() === "GET") return; /* never answered */ return r.fallback(); });
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
    await p.click('#top [data-act="st-sec"][data-id="cmonth"]'); await p.waitForTimeout(300);
    for (let i = 0; i < 2; i++) { const bk = p.locator('#main [data-act="st-mnav"][data-n="-1"]'); if (await bk.isDisabled()) break; /* 31.12: November 2026 is the first month */ await bk.click(); await p.waitForTimeout(300); }
    for (let i = 0; i < 6; i++) { await p.clock.fastForward(5000); await p.waitForTimeout(200); }
    const t = await p.evaluate(() => document.querySelector("#main").innerText);
    check(/K\u00f6hn\u0259 m\u0259lumatlar\u0131 y\u00fckl\u0259m\u0259k olmad\u0131/.test(t), "older data that never came is told as not loaded within 30 s (not shown as zeros): " + t.slice(0, 200));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
