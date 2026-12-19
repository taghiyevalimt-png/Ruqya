// 19.12 (owner, round 9 F2): «в разделе статистики в местах где зелёное поставь фильтр по xidmət: когда выбрали xidmət,
// во всех статистиках где есть про xidmət, только про эти xidmət показывало. Только в приложении; в PDF и Excel ничего
// не менять». A row of service chips between the section chips and the period header (multi-select, «Hamısı» clears),
// kept in localStorage «ruqya.stsvc»; hand corrections are not applied while filtered (one hint line says so);
// no row in «Qeydiyyat»; the Excel file is the same with and without a filter.
const zlib = require("zlib");
const L = require("../lib");
const { check } = L;
function unzip(buf) { const files = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) { const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + nlen).toString("utf8"), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize);
    files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize; }
  return files; }
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  let n = 0;
  const add = (d, svc, o = {}) => db.appts.push(Object.assign({ id: L.uuid(), reader_id: L.R1, date: d, time: String(9 + (n++ % 8)).padStart(2, "0") + ":00", duration: 60, name: "P" + n, phone: "050 700 " + String(10 + n).padStart(2, "0") + " 11", price: 0, share: 0, status: "wait", note: "", settled: false, service: svc, confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: d + "T05:00:00Z", updated_at: d + "T05:00:00Z" }, o));
  // this week (Saturday 12.12 – Friday 18.12; the clock is Friday 18.12 13:00 Baku)
  add("2026-12-13", "Ruqya"); add("2026-12-14", "Ruqya"); add("2026-12-15", "Ruqya", { status: "cancel" }); add("2026-12-15", "Ruqyə");
  add("2026-12-14", "Masaj"); add("2026-12-16", "Masaj", { place: "onlayn" });
  add("2026-12-16", "Hicama"); add("2026-12-17", "Psixoloq");
  // last week: one Masaj, two Ruqya
  add("2026-12-07", "Masaj"); add("2026-12-08", "Ruqya"); add("2026-12-09", "Ruqya");
  // a hand correction of this week's «Yazdı» of the agent (a total of every service)
  db.stat_edits.push({ id: L.uuid(), kind: "sales", per: "week", period_start: "2026-12-12", agent_id: L.AGENT, col: "a", value: 50, updated_by: L.OWNER, updated_at: "2026-12-17T06:00:00Z" });
  db.registrations.push({ id: L.uuid(), phone: "050 100 00 01", created_by: L.AGENT, created_at: "2026-12-17T08:00:00Z" });
  const opts = { db, clock: "2026-12-18T09:00:00Z", viewport: { width: 360, height: 740 } };
  const s = await L.open(L.OWNER, opts);
  try {
    const p = s.page;
    const ready = async () => { await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1800); };
    await ready();
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await L.goSec(p, "cweek"); await p.waitForTimeout(800);
    const chips = () => p.$$eval('#main .stsvc [data-act="st-svc"]', (xs) => xs.map((x) => (x.dataset.id || "*") + (x.getAttribute("aria-pressed") === "true" ? "+" : "")));
    const tiles = () => p.$$eval("#main .pertot b", (xs) => xs.map((x) => x.textContent.trim()));
    const pick = async (id) => { await p.click('#main .stsvc [data-act="st-svc"][data-id="' + id + '"]'); await p.waitForTimeout(500); };
    const svcHeads = () => p.$$eval('#main [data-st^="svc-"] thead tr.sub th', (xs) => [...new Set(xs.map((x) => x.getAttribute("data-wa")))]);
    const bigSvcCols = () => p.$$eval('#main [data-st^="big-"] thead tr.sub th.g3', (xs) => xs.map((x) => x.textContent.trim()));
    const hint = () => p.$$eval("#main .stsvcnote", (xs) => xs.map((x) => x.textContent.trim()).join("|"));
    const pencils = () => p.locator('#main [data-act="st-edit"]').count();
    const order = await p.evaluate(() => { const c = document.querySelector("#main .stsvc"), h = document.querySelector("#main .sthead"); return !!(c && h && (c.compareDocumentPosition(h) & 4)); });

    check(JSON.stringify(await chips()) === JSON.stringify(["*+", "Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel", "Psixoloq"]), "Bu həftə: Hamısı (on) + the services in order + Psixoloq of this period: " + JSON.stringify(await chips()));
    check(order, "the service row stands above the period header");
    check(JSON.stringify(await tiles()) === '["50","7","1"]', "no filter: Yazdı 50 (hand correction), Uğurlu 7, Ləğv 1: " + JSON.stringify(await tiles()));
    check(await pencils() > 0 && (await hint()) === "", "no filter: correction pencils, no hint");

    await pick("Masaj");
    check(JSON.stringify(await chips()) === JSON.stringify(["*", "Ruqya", "Hicama", "Kombo", "Masaj+", "Dr.Günel", "Psixoloq"]), "Masaj on, Hamısı off: " + JSON.stringify(await chips()));
    check(JSON.stringify(await tiles()) === '["2","2","0"]', "Masaj: Yazdı 2, Uğurlu 2, Ləğv 0 (the correction is not used): " + JSON.stringify(await tiles()));
    const dl = await p.$$eval("#main .pertot .dlt", (xs) => xs.map((x) => x.getAttribute("title") || ""));
    check(/: 1$/.test(dl[0] || ""), "↑↓ compares with last week's Masaj only (1): " + JSON.stringify(dl));
    check((await hint()) === "Yalnız: Masaj · əl ilə düzəlişlər nəzərə alınmır", "the hint: " + (await hint()));
    check(await pencils() === 0, "no correction pencils while filtered");
    check(JSON.stringify(await svcHeads()) === '["Masaj"]', "«Xidmətlər üzrə» only Masaj columns: " + JSON.stringify(await svcHeads()));
    check(JSON.stringify(await bigSvcCols()) === '["Masaj"]', "«Ümumi cədvəl» services: only Masaj: " + JSON.stringify(await bigSvcCols()));
    const sess = await p.$$eval('#main [data-st^="sess-"] tfoot td', (xs) => xs.map((x) => x.textContent.trim()));
    check(sess[sess.length - 1] === "2", "«Kim neçə seans yazıb» total 2: " + JSON.stringify(sess));
    const pl = await p.$$eval('#main [data-st^="big-"] tfoot tr:first-child td.num', (xs) => xs.map((x) => x.textContent.trim()));
    check(pl.join() === "—,—,—,2,2,0,2,1,1,0", "places of Masaj: ofis 1, onlayn 1: " + JSON.stringify(pl));

    await pick("Ruqya");
    check(JSON.stringify(await tiles()) === '["6","5","1"]', "Masaj + Ruqya (Ruqyə counts as Ruqya): Yazdı 6, Uğurlu 5, Ləğv 1: " + JSON.stringify(await tiles()));
    check((await hint()) === "Yalnız: Ruqya, Masaj · əl ilə düzəlişlər nəzərə alınmır", "the hint lists both (in the order of the chips): " + (await hint()));
    check(await p.evaluate(() => localStorage.getItem("ruqya.stsvc")) === '["Masaj","Ruqya"]', "kept in localStorage «ruqya.stsvc»");
    await pick("Masaj");
    check(JSON.stringify(await chips()) === JSON.stringify(["*", "Ruqya+", "Hicama", "Kombo", "Masaj", "Dr.Günel", "Psixoloq"]), "a second tap takes Masaj off: " + JSON.stringify(await chips()));
    await pick("Masaj");

    // Bugün: the row and the filter there too
    await L.goSec(p, "today"); await p.waitForTimeout(500);
    check((await chips()).includes("Masaj+") && (await chips()).includes("Ruqya+"), "Bugün has the row with the same choice");
    // Qeydiyyat: no service row
    await p.click('#top [data-act="st-sec"][data-id="reg"]'); await p.waitForTimeout(500);
    check(await p.locator("#main .stsvc").count() === 0 && (await hint()) === "", "Qeydiyyat: no service row, no hint");
    await L.goSec(p, "cweek"); await p.waitForTimeout(500);

    // Excel: the same file with and without the filter
    const xls = async () => {
      await p.click('[data-act="xls"]'); await p.waitForSelector("a[download]", { timeout: 20000 });
      const [d] = await Promise.all([p.waitForEvent("download"), p.click("a[download]")]);
      const X = unzip(require("fs").readFileSync(await d.path()));
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
      return Object.keys(X).filter((k) => /^xl\/(worksheets\/|sharedStrings|workbook)/.test(k)).sort().map((k) => k + "\n" + X[k]).join("\n");
    };
    const withF = await xls();
    check(/Masaj/.test(withF) && /Hicama/.test(withF) && /<sheet /.test(withF), "the Excel file has every service");
    await pick("");
    check(JSON.stringify(await chips()) === JSON.stringify(["*+", "Ruqya", "Hicama", "Kombo", "Masaj", "Dr.Günel", "Psixoloq"]), "Hamısı clears: " + JSON.stringify(await chips()));
    check(JSON.stringify(await tiles()) === '["50","7","1"]', "Hamısı: the corrected numbers again: " + JSON.stringify(await tiles()));
    const noF = await xls();
    check(withF === noF, "Excel identical with and without a filter (" + withF.length + " / " + noF.length + " chars)");

    // persistence: the choice survives a restart; an unknown name is dropped
    await pick("Hicama");
    await p.evaluate(() => localStorage.setItem("ruqya.stsvc", JSON.stringify(["Hicama", "Nonsense", "Hicama"])));
    await p.reload(); await ready();
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(800);
    check(JSON.stringify(await chips()) === JSON.stringify(["*", "Ruqya", "Hicama+", "Kombo", "Masaj", "Dr.Günel", "Psixoloq"]), "after reload: Hicama on (unknown dropped): " + JSON.stringify(await chips()));
    check(JSON.stringify(await tiles()) === '["1","1","0"]', "after reload: Hicama numbers: " + JSON.stringify(await tiles()));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }

  // a specialist: the row filters «Sizə kim neçə seans yazıb»
  const db2 = JSON.parse(JSON.stringify(db));
  const s2 = await L.open(L.SPEC, Object.assign({}, opts, { db: db2 }));
  try {
    const p = s2.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(1800);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await L.goSec(p, "cweek"); await p.waitForTimeout(600);
    const tot = () => p.$$eval('#main [data-st^="spag-"] tfoot td', (xs) => xs.map((x) => x.textContent.trim()).join("|"));
    const all = await tot();
    check(await p.locator('#main .stsvc [data-act="st-svc"]').count() >= 6, "a specialist has the row too");
    await p.click('#main .stsvc [data-act="st-svc"][data-id="Masaj"]'); await p.waitForTimeout(500);
    const ms = await tot();
    check(ms === "Cəmi|2|2|0", "specialist, Masaj: " + ms + " (all: " + all + ")");
    check(!s2.errors.length, "no page errors (specialist): " + s2.errors.join(" | "));
  } finally { await s2.close(); }
};
