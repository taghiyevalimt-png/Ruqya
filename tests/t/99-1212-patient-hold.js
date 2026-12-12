// 12.12 (bug hunt): a reserve's card links to the patient's card («1 seans · son: …»), and that card did not show the
// reserve at all — the patient looked like nobody was waiting for him. Now his standing reserves are at the top of the
// card (⏳ day, time, specialist, until when) with «Rezervə bax»; a reserve that ran out is not shown.
// Also: searching «Pasiyentlər» for a client who has only a reserve said «nobody found» — now it points to «Rezervlər».
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const t = L.bakuToday(), day = (n) => { const d = new Date(t + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  for (const lang of ["", "ru"]) {
    const now = Date.now(), iso = (ms) => new Date(ms).toISOString();
    const db = L.seed();
    const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R2, duration: 60, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: iso(now - 864e5), updated_at: iso(now - 864e5) }, o));
    mk({ date: day(5), time: "11:00", name: "Rəna Rezerv", phone: "050 111 22 33", status: "hold", hold_until: iso(now + 2 * 864e5) });
    mk({ date: day(9), time: "15:00", name: "Rəna Rezerv", phone: "050 111 22 33", status: "hold", hold_until: iso(now - 3600e3) });
    mk({ date: day(7), time: "10:00", name: "Təzə Müştəri", phone: "050 888 77 66", status: "hold", hold_until: iso(now + 2 * 864e5) });
    mk({ date: day(-30), time: "11:00", name: "Rəna Rezerv", phone: "050 111 22 33", status: "wait" });
    const s = await L.open(L.OWNER, { db, lang, viewport: { width: 390, height: 844 } });
    try {
      const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
      await p.click('#tabs [data-tab="patients"]'); await p.click('[data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(300);
      await p.click('#plist .card.hold:has-text("Rəna Rezerv") [data-act="view-appt"]'); await p.waitForTimeout(400);
      await p.click('#sheet [data-act="patient"]'); await p.waitForTimeout(400);
      const hb = await p.evaluate(() => [...document.querySelectorAll("#sheet .holdbox")].map((x) => x.textContent));
      check(hb.length === 1 && /11:00/.test(hb[0]) && /Əli|İlkin/.test(hb[0]), lang + ": the patient's card shows his standing reserve (not the run-out one): " + JSON.stringify(hb));
      await p.click('#sheet .holdbox [data-act="view-appt"]'); await p.waitForTimeout(400);
      check(await p.locator('#sheet [data-act="hold-ok"]').count() === 1, lang + ": «Rezervə bax» opens the reserve");
      // a client who has only a reserve: the patients' search says «in Rezervlər» and leads there
      await p.click('#sheet [data-act="close"]').catch(() => {}); await p.waitForTimeout(200);
      await p.click('[data-act="p-sec"][data-id="all"]'); await p.waitForTimeout(200);
      await p.fill("#q", "Təzə"); await p.waitForTimeout(500);
      const em = await p.textContent("#plist");
      check(/Rezerv|Резерв/.test(em) && /1/.test(em), lang + ": the search points to «Rezervlər»: " + em);
      await p.click('#plist [data-act="p-sec"][data-id="hold"]'); await p.waitForTimeout(400);
      check((await p.textContent("#plist")).includes("Təzə Müştəri"), lang + ": and there he is (the search kept)");
      check(!s.errors.length, lang + ": no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
