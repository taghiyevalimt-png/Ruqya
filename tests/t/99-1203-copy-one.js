// 03.12 (owner): «во всех статистиках статистику каждого отдельного агента можно было скопировать отдельно еще и
// вдобавок» — every table by person has «⧉ Ayrıca» next to «⧉ Kopyala»: a window lists the people, each with his own
// «Kopyala» that copies the title and that person's line only (the same line as in the whole copy). Also the small
// table of «Ləğv olunanlar». Tables not by person (by product, by day) keep only «Kopyala».
const { open, check, OWNER, AGENT, SPEC, seed, R1, R2, bakuToday, uuid } = require("../lib");
module.exports = async () => {
  const db = seed(), now = new Date().toISOString(), t = bakuToday();
  const mk = (rid, svc, by, st, fol) => ({ id: uuid(), reader_id: rid, date: t, time: "08:00", duration: 30, name: "X", phone: "050 100 00 0" + Math.floor(Math.random() * 9), price: 0, share: 0, status: st || "wait", note: "", settled: false, service: svc, confirmed: false, place: "ofis", follow: fol || 0, created_by: by, created_at: now, updated_at: now });
  db.appts.push(mk(R1, "Hicama", AGENT), mk(R2, "Ruqya", AGENT, "cancel", 1), mk(R1, "Ruqya", OWNER, "cancel"));
  const P1 = "cccccccc-0000-4000-8000-0000000000e1";
  db.products = [{ id: P1, name: "Ruqyalı su", price: 2.5, archived: false, sort: 1, created_at: now }];
  db.product_sales = [{ id: uuid(), date: t, product_id: P1, qty: 3, price: 2.5, amount: 7.5, names: "", created_by: AGENT, patient_of: SPEC, created_at: now },
    { id: uuid(), date: t, product_id: P1, qty: 1, price: 2.5, amount: 2.5, names: "", created_by: OWNER, patient_of: null, created_at: now }];
  let tested = 0;
  for (const lang of ["az", "ru"]) {
    const s = await open(OWNER, { db, init: [(l) => { try { localStorage.setItem("ruqya.lang", l); } catch (e) {} }, lang] });
    try {
      const p = s.page; await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const clip = async () => (await p.evaluate(() => navigator.clipboard.readText())).replace(/[  ]/g, " ");
      const one = async (where) => {
        const n = await p.locator('#main [data-act="st-copy-one"]').count();
        for (let i = 0; i < n; i++) {
          const box = p.locator('#main [data-act="st-copy-one"]').nth(i);
          const st = await box.evaluate((b) => b.closest(".pay,.cstat").getAttribute("data-st"));
          // the whole copy first
          await box.evaluate((b) => b.closest(".pay,.cstat").querySelector('[data-act="st-copy-t"]').click()); await p.waitForTimeout(200);
          const whole = await clip();
          await box.click(); await p.waitForSelector("#sheet .onelist, #sheet .empty");
          const names = await p.$$eval("#sheet .onerow span", (x) => x.map((e) => e.textContent.trim()));
          check(names.length >= 1, where + " " + st + ": people listed (" + lang + ")");
          for (let k = 0; k < names.length; k++) {
            await p.evaluate(() => navigator.clipboard.writeText(""));
            await p.click('#sheet [data-act="st-one-copy"][data-i="' + k + '"]'); await p.waitForTimeout(200);
            const txt = await clip(), ls = txt.split("\n");
            check(ls.length === 3 && ls[1] === "" && ls[0] === whole.split("\n")[0], where + " " + st + " " + names[k] + ": title + one line: " + JSON.stringify(txt));
            check(ls[2].indexOf(names[k]) === 0 && whole.split("\n").includes(ls[2]), where + " " + st + " " + names[k] + ": the same line as in the whole copy: " + JSON.stringify(ls[2]));
            check(!names.filter((o) => o !== names[k] && !o.startsWith(names[k]) && !names[k].startsWith(o)).some((o) => ls[2].indexOf(o + " - ") === 0), "only that person");
            tested++;
          }
          await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(200);
        }
        return n;
      };
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(300);
      const secs = await p.evaluate(() => [...document.querySelectorAll('#top [data-act="st-sec"]')].map((b) => b.dataset.id));
      let boxes = 0;
      for (const sec of secs) { await p.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await p.waitForTimeout(400); boxes += await one("stats " + sec); }
      check(boxes >= 3, "«Ayrıca» in the statistics tables by person: " + boxes);
      // tables not by person: only «Kopyala»
      const notPerson = await p.evaluate(() => [...document.querySelectorAll('#main .pay[data-st^="prodp-"], #main .pay[data-st^="regd-"]')].filter((x) => x.querySelector('[data-act="st-copy-one"]')).length);
      check(notPerson === 0, "no «Ayrıca» in tables by product or by day");
      // «Ləğv olunanlar»
      await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="cancel"]'); await p.waitForTimeout(1200);
      check((await one("cancel")) === 1, "«Ayrıca» over «Ləğv olunanlar»");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  check(tested >= 8, "person lines copied: " + tested);
};
