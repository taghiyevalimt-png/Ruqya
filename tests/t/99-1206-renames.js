// 06.12 (owner): «она заходит, меняет только имя пациента, затем отправляет в группу будто сегодня записала. Чтобы я это
// засёк и доказал им … отдельно подробно такие случаи тоже показывало в tarix dəyişiklikləri».
// Block «Tarix və ad dəyişiklikləri»: a booking whose patient name or phone was changed is shown with the change of day:
// «Ad: old → new», «Telefon: old → new», the session's day, «Qəbul yazılıb: <day> — <who wrote it>», «Adı dəyişib: <day>
// — <who>», «Yeni qəbul deyil … «Yazdı»da <day> gününə və <writer> adına sayılır», «Diqqət: qəbulu X yazıb, dəyişikliyi Y
// edib»; inner filter Hamısı / Tarix / Ad-telefon asked from the server (or= / moved / renamed); «Kopyala»; Russian.
const { open, check, OWNER, AGENT, R1, seed, uuid, bakuToday } = require("../lib");
const A2 = uuid(), A1 = uuid(), B1 = uuid(), C1 = uuid();
const iso = (daysAgo, h) => new Date(Date.parse(bakuToday(-daysAgo) + "T" + String(h).padStart(2, "0") + ":00:00Z") - 4 * 3600e3).toISOString();
const MON = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const az = (d) => { const [, m, dd] = d.split("-").map(Number); return dd + " " + MON[m - 1]; };
function mk() {
  const db = seed(), now = new Date().toISOString(), t1 = bakuToday(1);
  db.staff.push({ id: A2, name: "Tahirə", role: "agent", want: null, created_at: now, hide_stats: false });
  const ap = (id, name, phone, by, at) => ({ id, reader_id: R1, date: t1, time: "14:00", duration: 90, name, phone, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: by, created_at: at, updated_at: now });
  db.appts.push(ap(A1, "Günel", "055 797 34 55", AGENT, iso(3, 11)), ap(B1, "Mədinə", "", A2, iso(0, 9)), ap(C1, "Elşən", "", AGENT, iso(2, 10)));
  const up = (id, at, uid, row, o, n) => ({ id, at, uid, tbl: "appts", op: "UPDATE", row_id: row, old: o, new: n, moved: o.date !== n.date, renamed: o.name !== n.name || (o.phone || "") !== (n.phone || "") });
  db.audit_log = [
    up(2010, iso(0, 12), A2, A1, { name: "Güləndam", phone: "050 111 22 33", date: t1, time: "14:00", reader_id: R1 }, { name: "Günel", phone: "055 797 34 55", date: t1, time: "14:00", reader_id: R1 }),
    up(2009, iso(0, 11), A2, B1, { name: "M", date: t1, time: "14:00", reader_id: R1 }, { name: "Mədinə", date: t1, time: "14:00", reader_id: R1 }),
    up(2008, iso(0, 10), AGENT, C1, { name: "Elşən", date: bakuToday(0), time: "14:00", reader_id: R1 }, { name: "Elşən", date: t1, time: "14:00", reader_id: R1 }),
    up(2007, iso(0, 9), AGENT, C1, { name: "Elşən", date: t1, note: "" }, { name: "Elşən", date: t1, note: "zəng" }),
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
const log = (s) => s.ctl.log.filter((x) => /audit_log\?/.test(x)).map(decodeURIComponent);
module.exports = async () => {
  {
    const s = await open(OWNER, { db: mk() });
    try {
      const p = s.page; await openJournal(p);
      let L0 = await lines(p);
      check(/Pasiyentin adını və ya telefonunu dəyişdi/.test(L0[0]) && /Ad: Güləndam → Günel/.test(L0[0]) && new RegExp("Qəbul yazılıb: " + az(bakuToday(-3)) + " \\d{4}, 11:00 — Nurlana").test(L0[0]), "the full list names a rename and shows when the booking was written: " + L0[0]);
      s.ctl.log = [];
      await p.click('#sheet [data-act="audit-mode"][data-id="moves"]'); await p.waitForTimeout(700);
      check(log(s).some((x) => /or=\(moved\.eq\.true,renamed\.eq\.true\)/.test(x)), "both kinds asked from the server: " + log(s).join(" | "));
      L0 = await lines(p);
      check(L0.length === 3, "renames and the move, not the note: " + L0.length);
      const g = L0[0];
      check(/^Günel · Adı və telefonu dəyişdirilib/.test(g), "the card says what was changed: " + g);
      check(/Ad: Güləndam → Günel/.test(g) && /Telefon: 050 111 22 33 → 055 797 34 55/.test(g), "name and phone before → after: " + g);
      check(new RegExp("Seans günü: \\S+( \\S+)?, " + az(bakuToday(1))).test(g) && /Saat: 14:00/.test(g) && /Mütəxəssis: Əli/.test(g), "the session it is: " + g);
      check(new RegExp("Qəbul yazılıb: " + az(bakuToday(-3)) + " \\d{4}, 11:00 — Nurlana").test(g), "when and by whom first written: " + g);
      check(new RegExp("Adı dəyişib: " + az(bakuToday(0)) + " \\d{4}, 12:00 — Tahirə").test(g), "when and by whom renamed: " + g);
      check(new RegExp("Yeni qəbul deyil: bu qəbul " + az(bakuToday(-3)) + " \\d{4} yazılıb, " + az(bakuToday(0)) + " \\d{4} pasiyentin məlumatı dəyişdirilib\\. «Yazdı»da " + az(bakuToday(-3)) + " \\d{4} gününə və Nurlana adına sayılır").test(g), "the verdict: " + g);
      check(/Diqqət: qəbulu Nurlana yazıb, dəyişikliyi Tahirə edib/.test(g), "another person's booking renamed: " + g);
      const m = L0[1];
      check(/^Mədinə · Adı dəyişdirilib/.test(m) && /Ad: M → Mədinə/.test(m) && /Qəbul elə həmin gün yazılıb/.test(m) && !/Diqqət/.test(m), "own booking filled in the same day: " + m);
      check(/^Elşən · Tarixi dəyişdirilib/.test(L0[2]) && /Tarix: /.test(L0[2]), "the move is still there: " + L0[2]);
      // inner filter
      s.ctl.log = [];
      await p.click('#sheet [data-act="audit-kind"][data-id="name"]'); await p.waitForTimeout(600);
      check(log(s).some((x) => /renamed=eq\.true/.test(x)), "name/phone asked from the server");
      L0 = await lines(p); check(L0.length === 2 && L0.every((x) => /Adı/.test(x)), "only renames: " + L0.length);
      await p.click('#sheet [data-act="audit-kind"][data-id="date"]'); await p.waitForTimeout(600);
      check(log(s).some((x) => /moved=eq\.true/.test(x)), "dates asked from the server");
      L0 = await lines(p); check(L0.length === 1 && /Elşən/.test(L0[0]), "only the move");
      await p.click('#sheet [data-act="audit-kind"][data-id="name"]'); await p.waitForTimeout(600);
      await p.selectOption("#au-who", A2); await p.waitForTimeout(600);
      L0 = await lines(p); check(L0.length === 2, "Tahirə's renames: " + L0.length);
      // copy
      await p.evaluate(() => { window.__cp = null; const o = document.execCommand.bind(document); document.execCommand = function (c) { if (c === "copy") { window.__cp = document.activeElement && document.activeElement.value; return true; } return o(c); }; });
      await p.click('#sheet [data-act="audit-copy"] >> nth=0'); await p.waitForTimeout(200);
      const cp = await p.evaluate(() => window.__cp) || "";
      check(/^Günel — Adı və telefonu dəyişdirilib\nAd: Güləndam → Günel\nTelefon: 050 111 22 33 → 055 797 34 55\n/.test(cp) && /\nQəbul yazılıb: .*— Nurlana\n/.test(cp) && /\nAdı dəyişib: .*— Tahirə\n/.test(cp) && /Diqqət: qəbulu Nurlana yazıb, dəyişikliyi Tahirə edib/.test(cp), "copied proof: " + JSON.stringify(cp));
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  {
    const s = await open(OWNER, { db: mk(), lang: "ru" });
    try {
      const p = s.page; await openJournal(p);
      await p.click('#sheet [data-act="audit-mode"][data-id="moves"]'); await p.waitForTimeout(700);
      const g = (await lines(p))[0] || "";
      check(/Изменены имя и телефон/.test(g) && /Имя: Güləndam → Günel/.test(g) && /Имя поменял\(а\): .* — Tahirə/.test(g) && /Это не новый приём/.test(g) && /Внимание: приём записал\(а\) Nurlana, а поменял\(а\) Tahirə/.test(g), "Russian card: " + g);
      check(/Имя \/ телефон/.test(await p.textContent("#sheet")), "Russian inner filter");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
