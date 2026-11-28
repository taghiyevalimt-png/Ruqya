// Owner 28.11: «поменяй эти круги в чате перед именами, разноцветные круги недорого выглядят, нормальные обычные круги
// поставь». All the circles before the names are the same plain colour of the theme (light and dark), no inline colour.
const { open, check, OWNER, seed } = require("../lib");
module.exports = async () => {
  for (const dark of [false, true]) {
    const s = await open(OWNER, { db: seed(), colorScheme: dark ? "dark" : "light" });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
      await p.click('#tabs [data-tab="msg"]'); await p.locator(".clist .cav").first().waitFor();
      const av = await p.$$eval(".clist .cav", (xs) => xs.map((x) => ({ bg: getComputedStyle(x).backgroundColor, inl: x.getAttribute("style") || "", r: getComputedStyle(x).borderRadius })));
      check(av.length >= 2, "circles are there");
      check(av.every((a) => !a.inl), "no colour of its own per person: " + JSON.stringify(av));
      check(new Set(av.map((a) => a.bg)).size === 1 && av.every((a) => a.r === "50%"), "one plain colour, round: " + JSON.stringify(av));
      if (process.env.SHOT) await p.screenshot({ path: "out/chat-" + (dark ? "dark" : "light") + ".png" });
    } finally { await s.close(); }
  }
};
