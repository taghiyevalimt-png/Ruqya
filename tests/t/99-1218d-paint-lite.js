// 18.12 (c8, old phones drawing without the graphics chip): the light mode («html.lite») strips every expensive effect
// it is meant to strip — the VIP block's soft shadow (its own !important rule used to win), the shadow of «::after»
// parts (the switch knob), the two layers of the hidden «now» pulse, the sign-in logo's glow — and draws the patients'
// rows whole (content-visibility made each row that scrolled in lay out the whole list again). A normal phone keeps
// the full look. An Android 7–9 phone whose updated Chrome says «Android 10» is found through userAgentData.
const L = require("../lib");
const { check } = L;
const OLD = "Mozilla/5.0 (Linux; Android 9; SM-J600F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/80.0 Mobile Safari/537.36";
const NEW = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
const REDUCED = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
const init = (o) => { Object.defineProperty(navigator, "userAgent", { get: () => o.ua });
  Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8 }); Object.defineProperty(navigator, "deviceMemory", { get: () => 8 });
  if (o.pv) Object.defineProperty(navigator, "userAgentData", { get: () => ({ platform: "Android", mobile: true, brands: [], getHighEntropyValues: () => Promise.resolve({ platformVersion: o.pv }) }) }); };
// probe elements built from the app's own class names, read with the page's own stylesheet
const probe = () => {
  const cal = document.getElementById("cal") || document.body;
  const ev = document.createElement("button"); ev.className = "ev wait vip"; ev.style.cssText = "position:absolute;top:0;left:0;width:80px;height:40px"; cal.appendChild(ev);
  const now = document.createElement("div"); now.className = "nowline"; cal.appendChild(now);
  const box = document.createElement("div"); box.innerHTML = '<span class="tog"><i></i></span><div class="gate"><div class="brand"><img alt="" width="10" height="10"></div></div><div class="reader prow">x</div>';
  document.body.appendChild(box);
  const cs = (el, ps) => getComputedStyle(el, ps || null);
  const r = { lite: / lite\b/.test(" " + document.documentElement.className), vip: cs(ev).boxShadow, nowAfter: cs(now, "::after").display + "|" + cs(now, "::after").willChange,
    togAfter: cs(box.querySelector(".tog i"), "::after").boxShadow, gate: cs(box.querySelector(".gate .brand img")).filter, prow: cs(box.querySelector(".prow")).contentVisibility };
  ev.remove(); now.remove(); box.remove(); return r; };
const blurred = (sh) => sh.replace(/rgba?\([^)]*\)/g, "").split(",").some((one) => { const n = one.match(/-?[\d.]+px/g) || []; return n.length >= 3 && parseFloat(n[2]) > 0; });   // any shadow with a blur radius (x y BLUR spread)
async function look(ua, pv) {
  const s = await L.open(L.OWNER, { db: L.seed(), clock: "2026-12-17T07:30:00Z", viewport: { width: 360, height: 640 }, init: [init, { ua, pv }] });
  try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(800);
    const r = await p.evaluate(probe); r.errors = s.errors.slice(); return r; } finally { await s.close(); }
}
module.exports = async () => {
  const lite = await look(OLD);
  check(lite.lite, "Android 9 is the light mode");
  check(!blurred(lite.vip), "light mode: the VIP block has no soft (blurred) shadow: " + lite.vip);
  check(/inset/.test(lite.vip), "light mode: the VIP block keeps its thin inner line: " + lite.vip);
  check(/^none\|/.test(lite.nowAfter), "light mode: the hidden «now» pulse is not drawn (no layers of its own): " + lite.nowAfter);
  check(lite.togAfter === "none", "light mode: «::after» parts (switch knob) have no shadow: " + lite.togAfter);
  check(lite.gate === "none", "light mode: the sign-in logo has no drop-shadow filter: " + lite.gate);
  check(lite.prow === "visible", "light mode: the patients' rows are drawn whole (no relayout per row while scrolling): " + lite.prow);
  check(!lite.errors.length, "no page errors (light): " + lite.errors.join(" | "));

  const full = await look(NEW);
  check(!full.lite, "a new Android phone (8 cores, 8 GB) is not the light mode");
  check(blurred(full.vip), "normal phone: the VIP block keeps its soft shadow: " + full.vip);
  check(full.togAfter !== "none", "normal phone: the switch knob keeps its shadow");
  check(full.prow === "auto", "normal phone: rows still drawn only near the screen: " + full.prow);
  check(/drop-shadow/.test(full.gate), "normal phone: the sign-in logo keeps its glow: " + full.gate);

  const old8 = await look(REDUCED, "8.1.0");
  check(old8.lite, "«Android 10; K» (reduced user agent) on a real Android 8.1 → light mode through userAgentData");
  const new14 = await look(REDUCED, "14.0.0");
  check(!new14.lite, "«Android 10; K» on a real Android 14 stays in the full look");
  check(!old8.errors.length && !new14.errors.length, "no page errors (reduced UA)");
};
