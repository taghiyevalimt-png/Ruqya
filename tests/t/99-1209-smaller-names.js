// 09.12 19:01 (owner, iPhone screenshot): «размер имён пациентов в блоках и размер эмодзи ✅✅ уменьши немного, слишком
// большие»; «ekranda mütəxəssis 5 был дефолтным для всех». 19:37 (owner): «шрифт в блоках ещё меньше». Checked: a name in a block is 12 px (was 15), «Yazdı» 11 px, the marks
// 9.5 px (were 13–14); 5 specialists across by default and in Ayarlar (an own choice of 3 stays); a name word wider
// than its narrow column gets a smaller letter instead of being broken in the middle («Şahmur|ad»).
const L = require("../lib");
const { check, OWNER, seed, uuid, bakuToday, R1, R2 } = L;
module.exports = async () => {
  const db = seed(), t = bakuToday(), now = new Date().toISOString();
  db.appts = [];
  for (const n of ["Zeyd", "Rizvan", "Loğman"]) db.readers.push({ id: uuid(), name: n, archived: false, created_at: "2026-11-05T00:00:00Z", color: "", price: 0, share: 0 });
  const mk = (rid, time, name, o) => db.appts.push(Object.assign({ id: uuid(), reader_id: rid, date: t, time, duration: 90, name, phone: "050", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: true, place: "ofis", follow: 0, created_by: OWNER, created_at: now, updated_at: now }, o || {}));
  mk(R1, "10:00", "Jale"); mk(R2, "12:00", "Şahmurad"); mk(R1, "15:00", "Leyla", { duration: 60 });
  for (const [cols, tag] of [[null, "default"], ["3", "own 3"]]) {
    const s = await L.open(OWNER, { db, clock: t + "T05:00:00Z", viewport: { width: 390, height: 844 }, init: cols ? [(c) => localStorage.setItem("ruqya.calcols", c), cols] : undefined });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const g = await p.evaluate(() => { const ev = (n) => [...document.querySelectorAll("#cal .ev")].find((e) => e.firstElementChild.textContent.indexOf(n) === 0);
        const j = ev("Jale"), b = j.firstElementChild, mk = j.querySelector(".stw [aria-hidden]"), sh = ev("Şahmurad").firstElementChild;
        return { cls: document.getElementById("cal").className, cols: document.querySelectorAll("#cal .col").length, name: getComputedStyle(b).fontSize, mark: mk && getComputedStyle(mk).fontSize, wby: getComputedStyle(j.querySelector(".wby") || b).fontSize,
          sh: { lines: Math.round(sh.getBoundingClientRect().height / parseFloat(getComputedStyle(sh).lineHeight)), fits: sh.scrollWidth <= sh.clientWidth + 1, fs: parseFloat(getComputedStyle(sh).fontSize) } }; });
      if (!cols) {
        check(/\bcols5\b/.test(g.cls), tag + ": 5 specialists across by default: " + g.cls);
        check(g.name === "12px" && g.mark === "9.5px" && g.wby === "11px", tag + ": the name 12 px, the ✅ 9.5 px, «Yazdı» 11 px (19:37: smaller again): " + JSON.stringify([g.name, g.mark]));
        check(g.sh.lines === 1 && g.sh.fits && g.sh.fs >= 9, tag + ": «Şahmurad» on one line, a little smaller, not broken: " + JSON.stringify(g.sh));
        await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await L.goSec(p, "view", "set-sec"); await p.waitForTimeout(400);
        const st = await p.evaluate(() => [...document.querySelectorAll('[data-act="calcols"]')].map((b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")));
        check(JSON.stringify(st) === JSON.stringify(["3", "4", "5*"]), tag + ": Ayarlar shows 5 chosen: " + JSON.stringify(st));
      } else check(/\bcols3\b/.test(g.cls), tag + ": a choice made on the phone stays: " + g.cls);
      check(!s.errors.length, tag + ": no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
