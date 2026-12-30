// 31.12 (owner): «Ay statistikasında dəyişiklik lazımdır, bu ay misal üçün 1-31 dekabr sayılacaq, keçən ay 1-30 noyabr». A statistics month
// is the calendar month (it ran from its first Friday to the day before the next month's first Friday). Screen, comparison, rules, Excel.
const zlib = require("zlib"), fs = require("fs"), L = require("../lib"), { check } = L;
const unzip = (b) => { const o = {}; let e = b.length - 22; while (b.readUInt32LE(e) !== 0x06054b50) e--; let q = b.readUInt32LE(e + 16);
  for (let i = 0, n = b.readUInt16LE(e + 10); i < n; i++) { const m = b.readUInt16LE(q + 10), cs = b.readUInt32LE(q + 20), nl = b.readUInt16LE(q + 28), lo = b.readUInt32LE(q + 42), nm = b.slice(q + 46, q + 46 + nl).toString();
    const st = lo + 30 + b.readUInt16LE(lo + 26) + b.readUInt16LE(lo + 28), d = b.slice(st, st + cs); o[nm] = (m ? zlib.inflateRawSync(d) : d).toString(); q += 46 + nl + b.readUInt16LE(q + 30) + b.readUInt16LE(q + 32); } return o; };
module.exports = async () => {
  const go = async (clock, days, f, lang) => { const db = L.seed(); db.appts = [];
    days.forEach((d, i) => db.appts.push({ id: L.uuid(), reader_id: L.R1, date: d, time: "0" + (i % 9) + ":00", duration: 60, name: "P" + i, phone: "050 211 22 " + (10 + i), price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, follow: 0, place: "ofis", created_by: L.AGENT, created_at: d + "T06:00:00+00:00", updated_at: d + "T06:00:00+00:00" }));
    const s = await L.open(L.OWNER, { db, clock, lang }); try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="stats"]'); await p.click('#top [data-act="st-sec"][data-id="cmonth"]'); await p.waitForTimeout(900); await f(p); check(!s.errors.length, "no page errors: " + s.errors.join(" | ")); } finally { await s.close(); } };
  const head = async (p) => (await p.innerText("#main .sthead")).replace(/\s+/g, " "), tiles = (p) => p.$$eval("#main .pertot b.num", (x) => x.map((b) => b.textContent.trim()).slice(0, 2).join());
  const back = async (p) => { await p.click('#main .sthead [data-act="st-mnav"][data-n="-1"]'); await p.waitForTimeout(1500); };
  const D = ["2026-11-01", "2026-11-05", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-30"];
  await go("2026-12-31T08:00:00Z", D, async (p) => {
    let h = await head(p); check(/Bu ay — Dekabr 2026/i.test(h) && /1 dekabr – 31 dekabr 2026/.test(h) && /31 gün, ay hələ bitməyib/.test(h), "this month: " + h); check(await tiles(p) === "5,5", "1–4 and 30 December: " + await tiles(p));
    check(/1 noyabr – 30 noyabr/.test(await p.textContent("#main .cmpnote")), "compared with November: " + await p.textContent("#main .cmpnote"));
    check(/1-dən son gününə qədər/.test(await p.textContent("#main .rulesbox")) && !/ilk cümə/.test(await p.textContent("#main")), "the rules tell it");
    await back(p); h = await head(p); check(/Keçən ay — Noyabr 2026/i.test(h) && /1 noyabr – 30 noyabr 2026/.test(h) && /30 gün, ay bitib/.test(h), "last month: " + h); check(await tiles(p) === "3,3", "all of November, its first days too: " + await tiles(p));
    check(await p.locator('#main .sthead [data-act="st-mnav"][data-n="-1"]').isDisabled(), "nothing before November");
    await p.click('[data-act="xls"]'); await p.locator("#sheet a[download]").waitFor(); const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#sheet a[download]")]); const z = unzip(fs.readFileSync(await dl.path())), all = Object.keys(z).filter((k) => /sheet\d+\.xml$/.test(k)).map((k) => z[k]).join();
    check(/1 dekabr – 31 dekabr 2026/.test(all) && /1 noyabr – 30 noyabr 2026/.test(all) && !/4 dekabr – 31 dekabr|3 dekabr 2026\)/.test(all), "Excel has the same months");
  });
  await go("2026-12-31T20:30:00Z", D, async (p) => { let h = await head(p); check(/1 yanvar – 31 yanvar 2027/.test(h), "after New Year: " + h); await back(p); h = await head(p); check(/1 dekabr – 31 dekabr 2026/.test(h), "December is finished: " + h); check(await tiles(p) === "5,5", "December whole: " + await tiles(p));
    check(/1 noyabr – 30 noyabr/.test(await p.textContent("#main .cmpnote")), "compared with November"); });
  await go("2028-03-01T08:00:00Z", ["2028-02-01", "2028-02-29", "2028-03-01"], async (p) => { let h = await head(p); check(/1 mart – 31 mart 2028/.test(h), "March: " + h); check(/1 fevral/.test(await p.textContent("#main .cmpnote")) && /eyni sayda gün/.test(await p.textContent("#main .cmpnote")), "one day against one day"); await back(p); h = await head(p); check(/1 fevral – 29 fevral 2028/.test(h) && /29 gün/.test(h) && await tiles(p) === "2,2", "leap February: " + h); });
  await go("2026-12-31T08:00:00Z", D, async (p) => { const h = await head(p); check(/31 дн\., месяц ещё не закончился/.test(h), "Russian: " + h); check(/календарный: с 1-го по последнее число/.test(await p.textContent("#main .rulesbox")), "Russian rules"); await back(p); check(/30 дн\., месяц закончился/.test(await head(p)), "Russian last month"); }, "ru");
};
