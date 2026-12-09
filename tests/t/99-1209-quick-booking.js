// 09.12 21:05 (owner): «Дефолтным сделай тему gecə для всех»; «верни быструю запись — запись одним нажатием на
// календарь или запись одной строкой»; «лишнее — два раза писать имя внизу, если выбран специалист».
// Checked: Gecə even with an old «Qum» choice left; a tap on the calendar opens the short form (name and number, the
// rest in one line that opens on a tap) and saves at that time with that specialist; «Bir sətirlə yaz» fills the form;
// with a specialist chosen there is one row of names at the bottom (#spbar), not a second one under the column.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), tom = (() => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();
  for (const lang of ["az", "ru"]) {
    const db = L.seed(); db.appts = [];
    const s = await L.open(L.OWNER, { db, clock: t + "T05:00:00Z", viewport: { width: 390, height: 844 }, init: [(l) => { localStorage.setItem("ruqya.look", "sand"); localStorage.setItem("ruqya.lang", l); }, lang] });
    try {
      const p = s.page, tag = lang + ": "; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      check(await p.evaluate(() => document.documentElement.classList.contains("night") && getComputedStyle(document.body).backgroundColor === "rgb(48, 49, 71)"), tag + "Gecə for everybody, even with an old «Qum» choice");
      // a tap on Əli's column at 15:00
      const y = await p.evaluate(() => { const a = [...document.querySelectorAll("#cal .axis span, #cal .axis div")].find((e) => e.textContent.trim() === "15:00"); return a ? a.getBoundingClientRect().top + 8 : null; });
      const col = await p.locator('#cal .col[data-id="' + L.R1 + '"]').boundingBox();
      check(y && col, tag + "the calendar has 15:00 and Əli's column");
      await p.mouse.click(col.x + col.width / 2, y); await p.locator("#f-name").waitFor(); await p.waitForTimeout(400);
      const f = await p.evaluate(() => ({ sum: (document.getElementById("f-sum") || {}).textContent || "", more: document.getElementById("f-more") && document.getElementById("f-more").hidden, line: !!document.getElementById("f-line"), t: document.getElementById("f-time").value }));
      check(f.more && /15:00/.test(f.sum) && /Əli|Али/.test(f.sum) && !f.line && f.t === "15:00", tag + "a tap on the calendar: only name and number, the rest in one line: " + JSON.stringify(f));
      await p.fill("#f-name", "Tez Yazılan " + lang); await p.fill("#f-phone", "050 777 88 9" + (lang === "az" ? 1 : 2));
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800);
      check(s.db.appts.some((a) => a.name === "Tez Yazılan " + lang && a.time === "15:00" && a.reader_id === L.R1 && a.date === t), tag + "saved at 15:00 with Əli");
      // the summary opens
      await p.click("#fab"); await p.locator("#f-line").waitFor();
      await p.fill("#f-line", "Aysel " + lang + " 050 111 22 3" + (lang === "az" ? 3 : 4) + (lang === "az" ? " sabah" : " завтра") + " 14:00 " + (lang === "az" ? "Əli" : "Əli")); await p.waitForTimeout(300);
      const v = await p.evaluate(() => ["f-name", "f-phone", "f-date", "f-time", "f-reader"].map((id) => document.getElementById(id).value));
      check(v[0] === "Aysel " + lang && /050 111 22 3/.test(v[1]) && v[2] === tom && v[3] === "14:00" && v[4] === L.R1, tag + "«Bir sətirlə yaz» fills the form: " + JSON.stringify(v));
      await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(800);
      check(s.db.appts.some((a) => a.name === "Aysel " + lang && a.date === tom && a.time === "14:00"), tag + "saved from one line");
      // one specialist chosen: one row of names at the bottom
      await p.click('#cal .cal-foot [data-act="filter"][data-id="' + L.R1 + '"]'); await p.waitForTimeout(600);
      const g = await p.evaluate(() => ({ foot: !!document.querySelector("#cal .cal-foot"), sp: !document.getElementById("spbar").hidden, cols: document.querySelectorAll("#cal .col").length }));
      check(!g.foot && g.sp && g.cols === 1, tag + "a specialist chosen: no names under the column, the row at the bottom only: " + JSON.stringify(g));
      await p.click('#spbar [data-act="filter"][data-id="all"]'); await p.waitForTimeout(500);
      check(await p.locator("#cal .cal-foot").count() === 1, tag + "everyone again: the names under the columns");
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
