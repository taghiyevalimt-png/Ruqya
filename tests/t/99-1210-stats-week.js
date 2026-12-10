// 10.12 15:34 (owner): «“bugün” statistikasında arxaya gedəndə ancaq dünənə baxmaq olur. Elə et ki, son həftəyə baxmaq
// olsun». Checked: ‹ goes day by day — Dünən, «2 gün əvvəl» … «7 gün əvvəl» with the date — and stops there; the day's
// numbers are that day's (a booking written 3 days ago shows on «3 gün əvvəl», by the day it was written, owner 24.11);
// › comes back to Bugün; Russian too.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  for (const lang of ["az", "ru"]) {
    const db = L.seed(); db.appts = [];
    db.appts.push({ id: L.uuid(), reader_id: L.R1, date: day(2), time: "12:00", duration: 60, name: "Üç Gün Əvvəl", phone: "050 444 22 33", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: day(-3) + "T08:00:00Z", updated_at: day(-3) + "T08:00:00Z" });
    const s = await L.open(L.OWNER, { db, lang, clock: t + "T08:00:00Z", viewport: { width: 390, height: 844 } });
    try {
      const p = s.page, tag = lang + ": "; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400);
      await p.click('#top [data-act="st-sec"][data-id="today"]'); await p.waitForTimeout(300);
      const back = '#main .sthead [data-act="st-tday"][data-n="-1"]', fwd = '#main .sthead [data-act="st-tday"][data-n="1"]';
      const head = () => p.evaluate(() => document.querySelector("#main .sthead").textContent.replace(/\s+/g, " ").trim());
      const heads = [await head()], wrote = [];
      for (let i = 1; i <= 7; i++) { await p.click(back); await p.waitForTimeout(250); heads.push(await head()); wrote.push(/Nurlana ?1 ?1/.test((await p.textContent("#main")).replace(/\s+/g, ""))); }   // her row: the letter column and «Cəmi» 1
      check(lang === "az" ? /Dünən/.test(heads[1]) && /2 gün əvvəl/.test(heads[2]) && /7 gün əvvəl/.test(heads[7]) : /Вчера/.test(heads[1]) && /7 дн\. назад/.test(heads[7]), tag + "back day by day to a week ago: " + JSON.stringify([heads[1], heads[2], heads[7]]));
      check(await p.locator(back).isDisabled(), tag + "not further than a week back");
      check(wrote[2] === true && wrote.filter(Boolean).length === 1, tag + "the booking written 3 days ago is counted on that day only: " + JSON.stringify(wrote));
      for (let i = 0; i < 7; i++) { await p.click(fwd); await p.waitForTimeout(150); }
      check(/Bugün|Сегодня/.test(await head()) && await p.locator(fwd).isDisabled(), tag + "› back to today");
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
