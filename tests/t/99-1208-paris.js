// 08.12 (owner, from the mock-up «Mərkəz — премиальный вид»: «Парижскую квартиру сделай»): the Paris look.
// Day: cream #F7F2EA under a night-blue #26324A top and bottom bar, the open tab and the + in brass #D8B67E; night:
// deep blue #161D2C with #10172A bars. The date in the phone's own serif (nothing downloaded). A booking's window
// opens with its top in the specialist's colour. Text stays readable (4.5:1) on every new colour.
const L = require("../lib");
const { check } = L;
const lum = (c) => { const p = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
module.exports = async () => {
  // 09.12: the Paris look gave way to «Pearl» (day) / «Midnight» (night, the default) — the checks follow the new looks
  for (const [look, bg, bar, meta] of [["sand", "rgb(241, 243, 248)", "rgb(241, 243, 248)", "#FFFFFF"], ["night", "rgb(14, 22, 48)", "rgb(14, 22, 48)", "#24365F"]]) {
    const s = await L.open(L.OWNER, { db: L.seed(), viewport: { width: 390, height: 844 }, init: [(l) => { try { localStorage.setItem("ruqya.look2", l)   /* 09.12 17:01: Gecə is the default now; Tünd / Açıq chosen */; } catch (e) {} }, look] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const g = await p.evaluate(() => { const cs = (q) => getComputedStyle(document.querySelector(q));
        return { bg: getComputedStyle(document.body).backgroundColor, top: cs("#top").backgroundImage, topR: cs("#top").borderBottomLeftRadius, tabs: cs("#tabs").backgroundColor,
          on: cs('#tabs [aria-current="page"]').backgroundImage, onC: cs('#tabs [aria-current="page"]').backgroundColor, onInk: cs('#tabs [aria-current="page"]').color, fab: cs("#fab").backgroundImage,
          dt: cs("#top .daynav .label .dt").fontFamily, dtInk: cs("#top .daynav .label .dt").color, meta: document.querySelector('meta[name="theme-color"]').content }; });
      const tag = look + ": ";
      check(g.bg === bg, tag + "the page colour: " + g.bg);
      check(/gradient/.test(g.top), tag + "the top: the sky / the pearl running into the page: " + g.top.slice(0, 50));
      check(/gradient/.test(g.on) && /gradient/.test(g.fab) && cr(g.onC, g.onInk) >= 4.5, tag + "the open tab and the + platinum / navy, readable: " + JSON.stringify([g.onC, g.onInk]));
      check(/Noto Serif/.test(g.dt) && /Georgia/.test(g.dt) && (/rgba\(0, 0, 0, 0\)/.test(g.dtInk) || cr(g.dtInk, bar) >= 4.5), tag + "the date in the phone's serif (09.12: platinum / navy lettering): " + g.dt);
      check(g.meta === meta, tag + "the phone's bar takes the colour of the top: " + g.meta);
      // a booking's window: the top in the specialist's colour
      await p.click("#cal .ev >> nth=0"); await p.locator("#sheet .vhead").waitFor();
      const v = await p.evaluate(() => { const h = document.querySelector("#sheet .vhead"), c = getComputedStyle(h); return { bg: /gradient/.test(c.backgroundImage) ? getComputedStyle(document.body).backgroundColor : c.backgroundColor, ink: c.color, name: h.querySelector("h2").textContent, acts: document.querySelectorAll("#sheet .qacts .qa").length }; });
      check(!/rgba\(0, 0, 0, 0\)/.test(v.bg) && cr(v.bg, v.ink) >= 4.5 && /Test Pasiyent/.test(v.name) && v.acts >= 3, tag + "the booking's window opens (09.12: in the look's colours, not the specialist's), readable: " + JSON.stringify(v));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
