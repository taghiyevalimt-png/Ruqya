// Owner 28.11: «отдельная статистика для "Qeydiyyat Raqiherb"… с «bugün», «bu həftə», «keçən həftə», «bu ay», «keçən ay»,
// как у «məhsul»… Это всё должно синхронизироваться с excel и pdf». Counted per employee by the day written.
const zlib = require("zlib");
function unzip(buf) { const files = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) { const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + nlen).toString("utf8"), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize);
    files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize; }
  return files; }
const { open, check, OWNER, AGENT, SPEC, seed, uuid, bakuToday, goPer } = require("../lib");
module.exports = async () => {
  // the periods as the app counts them (Friday–Thursday weeks; months from the first Friday) — as in 99-1123-stats-oracle
  const ymd = (d) => d.toISOString().slice(0, 10), addD = (d, n) => ymd(new Date(Date.parse(d + "T00:00:00Z") + n * 864e5)), dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();
  const fri = (d) => addD(d, -((dow(d) - 6 + 7) % 7)) /* 19.12: weeks start on Saturday */, firstDay = (y, m) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); // 31.12.2026 (owner): a statistics month is the calendar month (until then from its first Friday)
  const block = (y, m) => ({ s: firstDay(y, m), end: addD(firstDay(m === 11 ? y + 1 : y, (m + 1) % 12), -1) });
  const T0 = bakuToday(), y0 = +T0.slice(0, 4), m0 = +T0.slice(5, 7) - 1; let cm = block(y0, m0); if (cm.s > T0) cm = block(m0 === 0 ? y0 - 1 : y0, (m0 + 11) % 12);
  const cmy = +cm.s.slice(0, 4), cmm = +cm.s.slice(5, 7) - 1, cw = fri(T0);
  const R = { cweek: { s: cw < "2026-11-06" ? "2026-11-06" : cw, end: addD(cw, 6) }, week: { s: addD(cw, -7), end: addD(cw, -1) }, cmonth: cm, month: block(cmm === 0 ? cmy - 1 : cmy, (cmm + 11) % 12) };
  const db = seed(), at = (d, h) => new Date(Date.parse(d + "T" + String(h).padStart(2, "0") + ":00:00+04:00")).toISOString();
  const add = (d, h, by, ph) => db.registrations.push({ id: uuid(), phone: ph, created_by: by, created_at: at(d, h) });
  const t = bakuToday();
  add(t, 0, AGENT, "050 100 00 01"); add(t, 0, AGENT, "050 100 00 02"); add(t, 0, OWNER, "050 100 00 03");   // today (00:xx Baku)
  add(R.week.s, 12, AGENT, "050 100 00 04"); add(R.week.s, 13, SPEC, "050 100 00 05");                        // last week
  add(R.month.s, 9, SPEC, "050 100 00 06");                                                                     // last month
  const exp = (s, e) => db.registrations.filter((x) => { const d = new Date(Date.parse(x.created_at) + 4 * 3600e3).toISOString().slice(0, 10); return d >= s && d <= e; });
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1800);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400);
    check(await p.locator('#top [data-act="st-sec"][data-id="reg"]').count() === 1, "a «Qeydiyyat» section in Statistika");
    await p.click('#top [data-act="st-sec"][data-id="reg"]'); await p.waitForTimeout(400);
    const pers = await p.$$eval('[data-act="st-per"]', (xs) => xs.map((x) => x.dataset.id));
    check(pers.join() === "today,cweek,cmonth", "Bugün, Bu həftə, Bu ay (08.12: the finished ones behind ‹): " + pers);
    const table = async () => p.$$eval('[data-st^="reg-"] tbody tr, [data-st^="reg-"] tfoot tr', (xs) => xs.map((r) => [...r.cells].map((c) => c.textContent.trim()).join("|")));
    for (const per of ["today", "cweek", "week", "cmonth", "month"]) {
      await goPer(p, per); await p.waitForTimeout(300);
      const r = per === "today" ? { s: t, e: t } : { s: R[per].s, e: R[per].end || R[per].e };
      const want = exp(r.s, r.e), rows = await table(), tot = rows[rows.length - 1];
      check(tot === "Cəmi|" + want.length, per + ": total " + want.length + ": " + JSON.stringify(rows));
      const nur = want.filter((x) => x.created_by === AGENT).length;
      check(rows.includes("Nurlana|" + nur), per + ": Nurlana " + nur + ": " + JSON.stringify(rows));
      if (per !== "today") check(await p.locator('[data-st^="regd-"] tbody tr').count() >= 1, per + ": the per-day table");
    }
    // Excel: a «Qeydiyyat» sheet with the same tables
    await p.click('[data-act="xls"]'); await p.locator('#sheet a.primary[download$=".xlsx"]').waitFor({ timeout: 20000 });
    check(/Qeydiyyat/.test(await p.textContent("#sheet")), "the window lists Qeydiyyat among the sheets");
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click('#sheet a.primary[download$=".xlsx"]')]);
    const x = unzip(require("fs").readFileSync(await dl.path()));
    const names = [...x["xl/workbook.xml"].matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
    check(names[names.length - 1] === "Qeydiyyat", "the last sheet is «Qeydiyyat»: " + names);
    const xml = x["xl/worksheets/sheet" + names.length + ".xml"], txt = [...xml.matchAll(/<t xml:space="preserve">([^<]*)<\/t>|<v>([^<]*)<\/v>/g)].map((m) => m[1] || m[2]).join("|");
    check(/Qeydiyyat Raqiherb — Bu həftə/.test(txt) && /Qeydiyyat Raqiherb — Keçən ay/.test(txt) && /Günlər üzrə/.test(txt), "the four periods, each with its tables: " + txt.slice(0, 300));
    const wk = exp(R.week.s, R.week.end || R.week.e).length;
    check(new RegExp("Keçən həftə — [^|]*\\|(?:[^|]*\\|){0,3}Kim\\|Qeydiyyat\\|").test(txt) && txt.split("Qeydiyyat Raqiherb — Keçən həftə")[1].split("Qeydiyyat Raqiherb — Bu ay")[0].includes("Cəmi|" + wk), "Keçən həftə total " + wk + " in Excel");
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // PDF: made from the same sheets
    await p.click('[data-act="pdf"]'); await p.locator('#sheet a.primary[download$=".pdf"]').waitFor({ timeout: 30000 });
    check(/Fayl hazırdır: \d+ səhifə/.test(await p.textContent("#sheet")) && /Qeydiyyat/.test(await p.textContent("#sheet")), "PDF ready, Qeydiyyat listed");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
