// 17.12 (three-way bug hunt, reviewer 2).
// 1) «Bir sətirlə yaz»: a date with its year («05.01.2027», «5.1.27») was not understood — the day silently stayed today
//    and its «05» was glued to the phone number; any digits after the number («17.12 9», «12 yanvar») went into it too:
//    a wrong number saved (another patient key, a wrong WhatsApp link). A day of another year shows its year in the «✓» line.
// 2) Calendar: one double time made every block of that specialist half-width for the whole day (names cut, numbers
//    gone). Now only the blocks that really stand beside each other share the width.
// 3) ru: «1 пациентов не было…» → a number-last sentence.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const db = L.seed(); db.appts = []; const day = "2026-12-18", cAt = "2026-12-15T08:00:00Z";
  const mk = (o) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R1, date: day, duration: 60, price: 0, share: 0, note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", status: "wait", created_by: L.AGENT, created_at: cAt, updated_at: cAt }, o));
  mk({ time: "09:00", name: "Gülnarə Məmmədova", phone: "050 100 00 01" }); mk({ time: "10:30", duration: 90, name: "Rəşad Əliyev", phone: "050 100 00 02" }); mk({ time: "14:00", name: "Aysel Həsənova", phone: "050 100 00 03" });
  mk({ time: "12:00", name: "Birinci Cüt", phone: "050 100 00 04" }); mk({ time: "12:00", name: "İkinci Cüt", phone: "050 100 00 05", reader_id: L.R1 });
  const s = await L.open(L.AGENT, { db, clock: "2026-12-17T04:10:00Z", viewport: { width: 360, height: 740 } });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    // 2) widths
    await L.goDay(p, day); await p.waitForTimeout(400);
    const w = await p.evaluate(() => { const o = {}; [...document.querySelectorAll("#cal .ev")].forEach((e) => { o[e.querySelector("b").textContent.trim()] = Math.round(e.getBoundingClientRect().width); }); return o; });
    const full = w["Gülnarə Məmmədova"];
    check(full > 100 && w["Rəşad Əliyev"] === full && w["Aysel Həsənova"] === full, "blocks that stand alone keep the full width: " + JSON.stringify(w));
    check(w["Birinci Cüt"] < full * 0.6 && w["İkinci Cüt"] < full * 0.6 && w["Birinci Cüt"] > full * 0.4, "the two on one time share it: " + JSON.stringify(w));
    // 1) the one-line entry
    await p.click("#fab"); await p.locator("#f-line").waitFor();
    const line = async (t) => { await p.fill("#f-line", t); await p.waitForTimeout(250); return p.evaluate(() => [document.getElementById("f-phone").value, document.getElementById("f-date").value, document.getElementById("f-time").value.slice(0, 5), document.getElementById("f-name").value, (document.querySelector("#sheet .lineinfo, #f-line-info, #sheet [data-lineinfo]") || { textContent: document.getElementById("sheet").innerText }).textContent]); };
    let r = await line("Aysel 050 111 22 33 05.01.2027 14:00 Əli");
    check(r[0] === "050 111 22 33" && r[1] === "2027-01-05" && r[2] === "14:00", "a date with its year: " + JSON.stringify(r.slice(0, 4)));
    check(/2027/.test(r[4]), "another year is shown in the «✓» line");
    r = await line("Aysel 050 111 22 33 5.1.27 9:30 Əli"); check(r[0] === "050 111 22 33" && r[1] === "2027-01-05" && r[2] === "09:30", "«5.1.27»: " + JSON.stringify(r.slice(0, 4)));
    r = await line("Aysel 050 111 22 33 12.12.2026 14:00"); check(r[0] === "050 111 22 33" && r[1] === "2026-12-12", "a past day with its year stays that day (not next year): " + JSON.stringify(r.slice(0, 4)));
    r = await line("Aysel 050 111 22 33 20.12 9 Əli"); check(r[0] === "050 111 22 33" && r[1] === "2026-12-20", "a lone digit after the number is not part of it: " + JSON.stringify(r.slice(0, 4)));
    r = await line("Aysel 050 111 22 33 12 yanvar 10:00"); check(r[0] === "050 111 22 33", "«12 yanvar» is not part of the number: " + JSON.stringify(r.slice(0, 4)));
    for (const [t, ph] of [["Aysel +994 (50) 111-22-33 sabah 10:00", "+994 (50) 111-22-33"], ["Aysel 00994 50 111 22 33 sabah 10:00", "00994 50 111 22 33"], ["Aysel +7 916 123 45 67 sabah 10:00", "+7 916 123 45 67"], ["Aysel 0501112233 20.12 10:00", "0501112233"], ["+994 50 210 29 26 10.01 Aysel 10:00", "+994 50 210 29 26"]]) {
      r = await line(t); check(r[0] === ph, "the whole number is kept: «" + t + "» → " + r[0]); }
    r = await line("+994 50 210 29 26 10.01 Aysel 10:00"); check(r[1] === "2027-01-10", "dd.mm of a month already past is next year: " + r[1]);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
  // 3) ru
  const s2 = await L.open(L.AGENT, { db: L.seed(), lang: "ru" });
  try { check(await s2.page.evaluate(() => !/пациентов не было больше 90/.test(document.documentElement.innerHTML)), "ru: no «{n} пациентов не было…»"); } finally { await s2.close(); }
};
