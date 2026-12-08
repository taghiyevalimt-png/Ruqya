// 08.12 (owner, from the mock-up «Mərkəz — премиальный вид»: «Парижскую квартиру сделай»): the Paris look.
// Day: cream #F7F2EA under a night-blue #26324A top and bottom bar, the open tab and the + in brass #D8B67E; night:
// deep blue #161D2C with #10172A bars. The date in the phone's own serif (nothing downloaded). A booking's window
// opens with its top in the specialist's colour. Text stays readable (4.5:1) on every new colour.
const L = require("../lib");
const { check } = L;
const lum = (c) => { const p = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
module.exports = async () => {
  for (const [look, bg, bar, meta] of [["sand", "rgb(247, 242, 234)", "rgb(38, 50, 74)", "#26324A"], ["night", "rgb(22, 29, 44)", "rgb(16, 23, 42)", "#10172A"]]) {
    const s = await L.open(L.OWNER, { db: L.seed(), viewport: { width: 390, height: 844 }, init: [(l) => { try { localStorage.setItem("ruqya.look", l); } catch (e) {} }, look] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const g = await p.evaluate(() => { const cs = (q) => getComputedStyle(document.querySelector(q));
        return { bg: getComputedStyle(document.body).backgroundColor, top: cs("#top").backgroundColor, topR: cs("#top").borderBottomLeftRadius, tabs: cs("#tabs").backgroundColor,
          on: cs('#tabs [aria-current="page"]').backgroundColor, onInk: cs('#tabs [aria-current="page"]').color, fab: cs("#fab").backgroundColor,
          dt: cs("#top .daynav .label .dt").fontFamily, dtInk: cs("#top .daynav .label .dt").color, meta: document.querySelector('meta[name="theme-color"]').content }; });
      const tag = look + ": ";
      check(g.bg === bg, tag + "the page colour: " + g.bg);
      check(g.top === bar && parseFloat(g.topR) >= 20 && g.tabs === bar, tag + "the top and the bottom bar night blue, the top rounded: " + JSON.stringify([g.top, g.topR, g.tabs]));
      check(g.on === "rgb(216, 182, 126)" && g.fab === "rgb(216, 182, 126)" && cr(g.on, g.onInk) >= 4.5, tag + "the open tab and the + in brass, readable: " + JSON.stringify([g.on, g.onInk, g.fab]));
      check(/Noto Serif/.test(g.dt) && /Georgia/.test(g.dt) && cr(g.dtInk, bar) >= 4.5, tag + "the date in the phone's serif, readable on the blue: " + g.dt);
      check(g.meta === meta, tag + "the phone's bar takes the colour of the top: " + g.meta);
      // a booking's window: the top in the specialist's colour
      await p.click("#cal .ev >> nth=0"); await p.locator("#sheet .vhead").waitFor();
      const v = await p.evaluate(() => { const h = document.querySelector("#sheet .vhead"), c = getComputedStyle(h); return { bg: c.backgroundColor, ink: c.color, name: h.querySelector("h2").textContent, acts: document.querySelectorAll("#sheet .qacts .qa").length }; });
      check(!/rgba\(0, 0, 0, 0\)/.test(v.bg) && cr(v.bg, v.ink) >= 4.5 && /Test Pasiyent/.test(v.name) && v.acts >= 3, tag + "the booking's window opens in its colour, readable: " + JSON.stringify(v));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
