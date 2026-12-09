// 09.12 17:01 (owner): «вот эти два дизайна (Gecə, Qum — the old looks redone flat, no shadows, for old phones) добавь
// как выбор в настройки, а дизайн gecə сделай дефолтным для всех»; «adları yuxarı qaldırmısan, narahatdır, aşağı daha
// rahat idi» — the specialists' row back at the bottom; «o təsdiqləndi zad hamısı eyni rəngdədir… ayırmaq olmur. Как
// раньше сделай через эмодзи» — the status in a calendar block as a mark again.
// Checked: Gecə (#303147, buttons #405577) is the default even with an old choice left under the old key; flat (no
// shadows on tabs, blocks, +); Ayarlar → Görünüş has Gecə / Qum / Tünd / Açıq; Qum (#CEBBA0) at once and after a
// reload; the opening in the window's colour; the specialists' row at the bottom (list view, a chosen specialist in the
// calendar), none at the top; marks ✅ / ✅✅ / ✅✅✅ / ✗, none for a waiting one; az and ru.
const L = require("../lib");
const { check, OWNER, seed, uuid, bakuToday, R1, R2 } = L;
module.exports = async () => {
  const db = seed(), t = bakuToday(), now = new Date().toISOString();
  db.appts = [];
  const mk = (rid, time, name, o) => db.appts.push(Object.assign({ id: uuid(), reader_id: rid, date: t, time, duration: 60, name, phone: "050", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: OWNER, created_at: now, updated_at: now }, o || {}));
  mk(R1, "09:00", "Oldu A"); mk(R2, "09:00", "Gelmedi B", { status: "noshow" }); mk(R1, "10:00", "Satis C", { status: "cancel", follow: 3 });   // a sale is stored as cancel + follow 3
  mk(R1, "15:00", "Tesdiq D", { confirmed: true }); mk(R2, "16:00", "Gozle E");
  for (const lang of ["az", "ru"]) {
    const s = await L.open(OWNER, { db, clock: t + "T08:00:00Z" /* 12:00 in Baku */, viewport: { width: 390, height: 844 },
      init: [(l) => { localStorage.setItem("ruqya.look", "sand"); localStorage.setItem("ruqya.lang", l); }, lang] });
    try {
      const p = s.page, tag = lang + ": ";
      const sp0 = await p.evaluate(() => getComputedStyle(document.getElementById("splash")).backgroundColor);
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const look = () => p.evaluate(() => { const cs = (q) => getComputedStyle(document.querySelector(q)), h = document.documentElement;
        return { bg: getComputedStyle(document.body).backgroundColor, btn: cs("html").getPropertyValue("--btn").trim(), meta: document.querySelector('meta[name="theme-color"]').content,
          flat: h.classList.contains("flat"), lk: [...h.classList].filter((c) => /^lk-/.test(c)).join(), sh: [cs("#tabs").boxShadow, cs("#fab").boxShadow, document.querySelector("#cal .ev") ? getComputedStyle(document.querySelector("#cal .ev")).boxShadow : "none"],
          splash: document.getElementById("splash") ? cs("#splash").backgroundColor : null }; });
      let m = await look();
      check(m.bg === "rgb(48, 49, 71)" && /405577/i.test(m.btn) && m.meta === "#303147" && m.lk === "lk-gece", tag + "Gecə is the default, even with an old «sand» left: " + JSON.stringify(m));
      check(m.flat && m.sh[0] === "none" && m.sh[1] === "none" && (m.sh[2] === "none" || m.sh[2].split(/,(?![^(]*\))/).every((x) => /inset$/.test(x.trim())))   /* a block keeps only its thin inner rim */, tag + "flat, no shadows (old phones): " + JSON.stringify(m.sh));
      check(sp0 === "rgb(48, 49, 71)", tag + "the opening in the window's colour: " + sp0);
      // the marks in the blocks
      const ev = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => { const w = e.querySelector(".stw"); return [e.textContent.slice(0, 9), w ? w.querySelector("[aria-hidden]").textContent : "", w ? w.title : ""]; }));
      const mark = (n) => (ev.find((x) => x[0].indexOf(n) === 0) || [])[1];
      check(mark("Oldu A") === "✅✅" && mark("Gelmedi B") === "✗" && mark("Satis C") === "✅✅✅" && mark("Tesdiq D") === "✅" && mark("Gozle E") === "", tag + "marks: ✅✅ took place, ✗ did not come, ✅✅✅ sold, ✅ confirmed, none waiting: " + JSON.stringify(ev));
      check(ev.every((x) => !x[1] || x[2].length > 2), tag + "each mark says its word to a screen reader: " + JSON.stringify(ev.map((x) => x[2])));
      // the specialists at the bottom
      await p.click('#cal .cal-foot .fn >> nth=0'); await p.waitForTimeout(600);
      const sp = () => p.evaluate(() => { const b = document.getElementById("spbar"), r = b.getBoundingClientRect(), tb = document.getElementById("tabs").getBoundingClientRect();
        return { shown: !b.hidden, low: r.top > innerHeight * 0.7 && r.bottom <= tb.top + 1, n: b.querySelectorAll('[data-act="filter"]').length, top: document.querySelectorAll("#main .calf .chip.sp,#main .calf .chip.spall").length }; });
      let g = await sp();
      check(g.shown && g.low && g.n === 3 && !g.top, tag + "a specialist chosen: the row at the bottom, above the tabs, none at the top: " + JSON.stringify(g));
      await p.click('#spbar [data-act="filter"][data-id="all"]'); await p.waitForTimeout(500);
      await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(500);
      g = await sp();
      check(g.shown && g.low && !g.top, tag + "the list: the row at the bottom: " + JSON.stringify(g));
      await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(300);
      // Ayarlar → Görünüş
      await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await L.goSec(p, "view", "set-sec"); await p.waitForTimeout(400);
      const btns = await p.evaluate(() => [...document.querySelectorAll('[data-act="look"]')].map((b) => b.dataset.id + (b.getAttribute("aria-pressed") === "true" ? "*" : "")));
      check(JSON.stringify(btns) === JSON.stringify(["gece*", "qum", "night", "sand"]), tag + "four looks, Gecə chosen: " + JSON.stringify(btns));
      await p.click('[data-act="look"][data-id="qum"]'); await p.waitForTimeout(400);
      m = await look();
      check(m.bg === "rgb(206, 187, 160)" && m.meta === "#CEBBA0" && m.flat && m.lk === "lk-qum", tag + "Qum at once: " + JSON.stringify(m));
      await p.reload(); const sp1 = await p.evaluate(() => getComputedStyle(document.getElementById("splash")).backgroundColor);
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      m = await look(); m.splash = sp1;
      check(m.bg === "rgb(206, 187, 160)" && sp1 === "rgb(206, 187, 160)", tag + "Qum stays after a reload: " + JSON.stringify(m));
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
