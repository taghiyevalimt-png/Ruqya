// 09.12 (owner, a WhatsApp screenshot of the message: «Раньше была кнопка «təsdiq» с автоматическим сообщением, это
// обязательно нужно»): in a booking's window «Təsdiq» opens WhatsApp with the confirmation request already written
// (the same text as in the list); «Təsdiq aldı» marks that the patient confirmed. Nothing is sent by itself. A cancelled
// or finished session has no «Təsdiq».
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  for (const lang of ["", "ru"]) {
    const db = L.seed(), t = L.bakuToday(), now = new Date().toISOString(); db.appts = [];
    const mk = (time, name, st) => db.appts.push({ id: L.uuid(), reader_id: L.R1, date: t, time, duration: 60, name, phone: "050 111 22 33", price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
    mk("15:00", "Gələcək", "wait"); mk("16:00", "Ləğv Edən", "cancel");
    const s = await L.open(L.OWNER, { db, lang, clock: t + "T05:30:00Z", viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click("#cal >> text=Gələcək"); await p.locator("#sheet .qacts").waitFor();
      const q = await p.evaluate(() => [...document.querySelectorAll("#sheet .qacts .qa")].map((x) => ({ t: x.textContent.trim(), href: x.getAttribute("href") || "", act: x.getAttribute("data-act") || "" })));
      const tag = (lang || "az") + ": ";
      const msg = q.find((x) => /wa\.me\/994501112233\?text=/.test(x.href));
      const txt = msg ? decodeURIComponent(msg.href.split("text=")[1]) : "";
      check(msg && msg.t === (lang ? "Подтвердить" : "Təsdiq"), tag + "«Təsdiq» opens WhatsApp with a written message: " + JSON.stringify(q));
      check(lang ? /Вы записаны на сеанс рукьи к Əli — сегодня/.test(txt) : /^Salam, hər vaxtınız xeyir!\nSiz bugün .+ 15:00 da Əli bəyin ruqya seansına yazılmısız\.\nZəhmət olmasa gələcəyinizi təsdiqləyin\.$/.test(txt), tag + "the confirmation request as before: " + JSON.stringify(txt));
      check(q.some((x) => x.act === "conf"), tag + "and the switch «Təsdiq aldı» beside it");
      check(q.map((x) => x.t.replace(/^[✓✕]/, "")).length === 5, tag + "five actions in a row: " + q.map((x) => x.t).join(" · "));
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
      await p.evaluate(() => document.querySelector('#main .calf [data-f="c"]').click()); await p.waitForTimeout(400);
      await p.click("#cal >> text=Ləğv Edən"); await p.locator("#sheet").waitFor(); await p.waitForTimeout(300);
      check(!(await p.evaluate(() => [...document.querySelectorAll("#sheet .qacts .qa")].some((x) => /text=/.test(x.getAttribute("href") || "")))), tag + "a cancelled session: no confirmation message");
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
