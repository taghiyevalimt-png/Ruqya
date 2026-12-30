// 06.12 (owner): «самое главное … увидеть с какой даты на какую дату поменяли … когда в первый раз был записан пациент
// (какой день) … и дату изменения … отдельный блок по изменению дат», to show staff that a session in the statistics is
// an old booking moved to another day, not a new patient.
// The journal: a booking's date change says «Tarix: old → new» first, «Qəbul yazılıb: <day, time> — <who>» (from the
// booking itself, or for a deleted one from the journal's INSERT line) and the change's full date. Block «Tarix
// dəyişiklikləri»: asked from the server (moved=eq.true), one card per move with both dates, when and by whom it was
// written, when and by whom moved, «Yeni qəbul deyil…», and «Kopyala» for WhatsApp. Russian too.
const { open, check, OWNER, AGENT, R1, seed, uuid, bakuToday } = require("../lib");
const A2 = uuid(), A1 = uuid(), GONE = uuid();
const iso = (daysAgo, h) => new Date(Date.parse(bakuToday(-daysAgo) + "T" + String(h).padStart(2, "0") + ":00:00Z") - 4 * 3600e3).toISOString();
const MON = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const ay = (d) => { const [y, m, dd] = d.split("-").map(Number); return dd + " " + MON[m - 1] + " " + y; };   // 30.12: always with the year (1–10 January: «29 dekabr 2026», az() had put the year in already)
const az = (d) => { const [y, m, dd] = d.split("-").map(Number); return dd + " " + MON[m - 1] + (String(y) !== bakuToday(0).slice(0, 4) ? " " + y : ""); };
function mk() {
  const db = seed(), now = new Date().toISOString(), d1 = bakuToday(4), d2 = bakuToday(6);
  db.staff.push({ id: A2, name: "Tahirə", role: "agent", want: null, created_at: now, hide_stats: false });
  db.appts.push({ id: A1, reader_id: R1, date: d2, time: "14:00", duration: 90, name: "Günel", phone: "055 999 01 01", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: iso(4, 13), updated_at: now });
  const up = (id, at, uid, row, o, n) => ({ id, at, uid, tbl: "appts", op: "UPDATE", row_id: row, old: o, new: n, moved: o.date !== n.date, renamed: o.name !== n.name || (o.phone || "") !== (n.phone || "") });
  db.audit_log = [
    up(2010, iso(0, 16), A2, A1, { name: "Günel", date: d1, time: "14:00", reader_id: R1 }, { name: "Günel", date: d2, time: "14:00", reader_id: R1 }),
    up(2009, iso(0, 15), AGENT, A1, { name: "Günel", date: d1, time: "12:00", reader_id: R1 }, { name: "Günel", date: d1, time: "14:00", reader_id: R1 }),
    up(2008, iso(1, 12), OWNER, GONE, { name: "Zarina", date: bakuToday(2), time: "10:00", reader_id: R1 }, { name: "Zarina", date: bakuToday(3), time: "11:30", reader_id: R1 }),
    { id: 2007, at: iso(1, 11), uid: A2, tbl: "appts", op: "INSERT", row_id: uuid(), old: null, new: { name: "Firudin", date: d1, time: "21:00", reader_id: R1 }, moved: false, renamed: false },
    { id: 1500, at: iso(10, 9), uid: AGENT, tbl: "appts", op: "INSERT", row_id: GONE, old: null, new: { name: "Zarina", date: bakuToday(2), time: "10:00", reader_id: R1 }, moved: false, renamed: false },
  ];
  return db;
}
const lines = (p) => p.evaluate(() => [...document.querySelectorAll("#sheet .log")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
async function openJournal(p) {
  await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1000);
  await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(250);
  await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(250);
  await p.click('#main [data-act="audit"]'); await p.locator("#sheet .log").first().waitFor({ timeout: 5000 }); await p.waitForTimeout(600);
}
module.exports = async () => {
  {
    const s = await open(OWNER, { db: mk() });
    try {
      const p = s.page; await openJournal(p);
      let L0 = await lines(p);
      const g = L0[0] || "";
      check(/Qəbulun tarixini dəyişdi/.test(g), "the title says the day was changed: " + g);
      check(new RegExp("Tarix: \\S+( \\S+)?, " + az(bakuToday(4)) + " → \\S+( \\S+)?, " + az(bakuToday(6))).test(g), "from which day to which day (with weekday): " + g);
      check(new RegExp("Qəbul yazılıb: " + ay(bakuToday(-4)) + ", 13:00 — Nurlana").test(g), "when and by whom the booking was first written: " + g);
      check(new RegExp("Tahirə · " + az(bakuToday(0)) + ", 16:00").test(g), "the change's full date: " + g);
      const z = L0.find((x) => /Zarina/.test(x) && /Qəbulun tarixini/.test(x)) || "";
      check(new RegExp("Qəbul yazılıb: " + ay(bakuToday(-10)) + ", 09:00 — Nurlana").test(z), "a deleted booking: first writing from the journal: " + z);
      const ins = L0.find((x) => /Firudin/.test(x)) || "";
      check(!/Qəbul yazılıb/.test(ins), "a new booking line needs no «yazılıb» (it is the writing)");
      // the block «Tarix dəyişiklikləri»
      s.ctl.log = [];
      await p.click('#sheet [data-act="audit-mode"][data-id="moves"]'); await p.waitForTimeout(700);
      check(s.ctl.log.some((x) => /audit_log\?.*or=\(moved\.eq\.true,renamed\.eq\.true\)/.test(decodeURIComponent(x))), "asked from the server: " + s.ctl.log.filter((x) => /audit_log/.test(x)).join(" | "));
      L0 = await lines(p);
      check(L0.length === 2, "only the two date changes (not the time-only one, not the new booking): " + L0.length);
      const c = L0[0];
      check(/^Günel/.test(c) && new RegExp(az(bakuToday(4)) + " → \\S+( \\S+)?, " + az(bakuToday(6))).test(c) && /Saat: 14:00/.test(c) && /Mütəxəssis: Əli/.test(c), "card: patient, both days, time, specialist: " + c);
      check(new RegExp("Qəbul yazılıb: " + ay(bakuToday(-4)) + ", 13:00 — Nurlana").test(c) && new RegExp("Tarixi dəyişib: " + ay(bakuToday(0)) + ", 16:00 — Tahirə").test(c), "card: written when/by whom, moved when/by whom: " + c);
      check(new RegExp("Yeni qəbul deyil: " + ay(bakuToday(-4)) + " yazılıb").test(c), "card: «not a new booking»: " + c);
      check(/Saat: 10:00 → 11:30/.test(L0[1]) && /Baza paneli|Admin/.test(L0[1]), "a moved time is shown too: " + L0[1]);
      check(await p.locator("#au-g").count() === 0 && await p.locator('#sheet [data-act="audit-f"]').count() === 0 && /Kim dəyişib/i.test(await p.textContent("#sheet")), "the block has its own filters (who moved, days)");
      // a person: only Tahirə's moves
      await p.selectOption("#au-who", A2); await p.waitForTimeout(600);
      check(s.ctl.log.some((x) => /moved\.eq\.true/.test(decodeURIComponent(x)) && x.includes(A2)), "person + moves asked together");
      L0 = await lines(p); check(L0.length === 1 && /Günel/.test(L0[0]), "Tahirə moved one: " + L0.length);
      // copy for WhatsApp
      await p.evaluate(() => { window.__cp = null; const o = document.execCommand.bind(document); document.execCommand = function (c) { if (c === "copy") { window.__cp = document.activeElement && document.activeElement.value; return true; } return o(c); }; });
      await p.click('#sheet [data-act="audit-copy"]'); await p.waitForTimeout(200);
      const cp = await p.evaluate(() => window.__cp) || "";
      check(/Günel — Tarixi dəyişdirilib/.test(cp) && /\nTarix: .* → /.test(cp) && /\nQəbul yazılıb: .*— Nurlana/.test(cp) && /\nTarixi dəyişib: .*— Tahirə/.test(cp) && /Yeni qəbul deyil/.test(cp), "the copied text is the proof: " + JSON.stringify(cp));
      // back to all changes
      await p.click('#sheet [data-act="audit-mode"][data-id="all"]'); await p.waitForTimeout(600);
      check(await p.locator('#sheet [data-act="audit-f"]').count() === 4, "back: the action filter again");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  {
    const s = await open(OWNER, { db: mk(), lang: "ru" });
    try {
      const p = s.page; await openJournal(p);
      await p.click('#sheet [data-act="audit-mode"][data-id="moves"]'); await p.waitForTimeout(700);
      const c = (await lines(p))[0] || "";
      check(/Приём записан: .* — Nurlana/.test(c) && /Дату поменял\(а\): .* — Tahirə/.test(c) && /Это не новый приём/.test(c) && /Копировать/.test(c), "Russian card: " + c);
      check(/Изменения дат и имён/.test(await p.textContent("#sheet")), "Russian block name");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
