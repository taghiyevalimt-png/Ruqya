// 09.12 (owner, from the mock-ups: «эти два последние варианта пусть будут только в приложении. Одна темная, другая
// светлая. Темная у всех по дефолту, но в настройках смогут поменять на светлую»): «Midnight» (night-blue sky,
// platinum) for everybody by default, «Pearl» (pearl white, navy) in Ayarlar → Görünüş («Tünd» / «Açıq»).
// The specialists' colours only in the calendar's blocks (owner: «разноцветные блоки пусть будут только в блоках, а не
// в названиях клиентов и в других местах»): not under the columns, not in a patient's initials, not in a booking's window.
const L = require("../lib");
const { check } = L;
const rgb = (c) => c.replace(/\s+/g, "");
module.exports = async () => {
  for (const look of ["night", "sand"]) {   // 09.12 17:01: Gecə is the default now; Tünd / Açıq are chosen
    const lt = look === "sand";
    const db = L.seed(); db.readers[0].color = "#4F6B55";
    const s = await L.open(L.OWNER, { db, viewport: { width: 390, height: 844 }, init: [(l) => { localStorage.setItem("ruqya.look2", l); }, look] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const g = await p.evaluate(() => { const cs = (q, k) => { const e = document.querySelector(q); return e ? getComputedStyle(e)[k] : null; };
        return { night: document.documentElement.classList.contains("night"), bg: cs("body", "backgroundColor"), tab: cs('#tabs [aria-current="page"]', "backgroundImage"), top: cs("#top", "backgroundImage"),
          fnp: cs("#cal .cal-foot .fn .fnp", "backgroundColor"), circles: document.querySelectorAll(".fm,.vmono,.pmono,.sviz .sm").length, ev: cs("#cal .ev", "backgroundColor"), meta: document.querySelector('meta[name="theme-color"]').content }; });
      const tag = (look || "default") + ": ";
      check(g.night === !lt, tag + "the look: " + g.night);
      check(rgb(g.bg) === (lt ? "rgb(241,243,248)" : "rgb(14,22,48)") && g.meta === (lt ? "#FFFFFF" : "#24365F"), tag + "Midnight / Pearl page and bar: " + g.bg + " " + g.meta);
      check(/gradient/.test(g.tab) && /gradient/.test(g.top), tag + "the open tab platinum / navy, the top a sky / pearl: " + g.tab.slice(0, 60));
      // 13:35 (owner): the names under the columns in their specialist's colour — the same as his blocks; no initials in circles
      check(/^rgb\(/.test(rgb(g.ev)) && rgb(g.fnp) === rgb(g.ev) && g.circles === 0, tag + "the name under the column in the colour of the blocks, no circles: " + [g.ev, g.fnp, g.circles]);
      await p.click("#cal .ev"); await p.locator("#sheet .vhead").waitFor();
      const vh = await p.evaluate(() => getComputedStyle(document.querySelector("#sheet .vhead")).backgroundColor + "|" + getComputedStyle(document.querySelector("#sheet .vhead")).backgroundImage);
      check(vh.indexOf(g.ev.replace(/\s+/g, " ")) < 0, tag + "the booking's window is not in the specialist's colour: " + vh);
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(700);
      check(await p.evaluate(() => document.querySelectorAll("#plist .reader").length > 0 && !document.querySelector("#plist .pmono")), tag + "Pasiyentlər: no initials in circles");
      // Ayarlar → Görünüş: «Tünd» / «Açıq»
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(500); await L.goSec(p, "view", "set-sec").catch(() => {}); await p.waitForTimeout(500);
      const btns = await p.evaluate(() => [...document.querySelectorAll('[data-act="look"]')].map((b) => b.textContent.trim() + (b.getAttribute("aria-pressed") === "true" ? "*" : "")));
      check(JSON.stringify(btns) === JSON.stringify(lt ? ["Gecə", "Qum", "Tünd", "Açıq*"] : ["Gecə", "Qum", "Tünd*", "Açıq"]), tag + "the choice in Ayarlar: " + JSON.stringify(btns));
      await p.click('[data-act="look"][data-id="' + (lt ? "night" : "sand") + '"]'); await p.waitForTimeout(500);
      const sw = await p.evaluate(() => [document.documentElement.classList.contains("night"), getComputedStyle(document.body).backgroundColor, localStorage.getItem("ruqya.look2")]);
      check(sw[0] === lt && rgb(sw[1]) === (lt ? "rgb(14,22,48)" : "rgb(241,243,248)"), tag + "switched at once: " + JSON.stringify(sw));
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
