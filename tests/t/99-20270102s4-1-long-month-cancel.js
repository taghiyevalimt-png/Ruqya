// 02.01.2027 (s4): on 28–30 March (also 30 May, July, October, December) the whole shorter month before stands on the other side, and the
// arrow under «Ləğv» counted the cancelled of the days ahead too — an equal number showed a rise (owner 22.12: both sides up to today).
// In Excel / PDF «Ləğv» of a running period stood beside «eyni sayda gün» with nothing saying that it holds the days ahead.
const zlib = require("zlib"), fs = require("fs");
const { open, check, goSec, OWNER, AGENT, R1, seed, uuid } = require("../lib");
function unzip(buf) { let o = "", i = 0; while (buf.readUInt32LE(i) === 0x04034b50) { const m = buf.readUInt16LE(i + 8), c = buf.readUInt32LE(i + 18), h = i + 30 + buf.readUInt16LE(i + 26) + buf.readUInt16LE(i + 28), d = buf.slice(h, h + c); o += (m === 8 ? zlib.inflateRawSync(d) : d).toString("utf8"); i = h + c; } return o; }
const run = async (clock, dates, lang, f) => {
  const db = seed(); db.appts = dates.map((date, i) => ({ id: uuid(), reader_id: R1, date, time: "1" + i + ":00", duration: 30, name: "P" + i, phone: "050 211 22 3" + i, price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: "2027-01-10T08:00:00Z", updated_at: "2027-01-10T08:00:00Z" }));
  const s = await open(OWNER, { db, clock, lang });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="stats"]'); await goSec(p, "cmonth");
    await p.waitForFunction(() => { const i = document.querySelectorAll("#main .pertot .dlt")[2]; return i && i.title && /Fevral|Февраль/.test(document.querySelector("#main .cmpnote").textContent); }, null, { timeout: 15000 });
    const r = await p.evaluate(() => { const t = document.querySelectorAll("#main .pertot > div")[2]; return { n: t.querySelector("b").textContent, d: t.querySelector(".dlt").textContent.trim(), note: document.querySelector("#main .cmpnote").textContent }; });
    await p.click('[data-act="xls"]'); await p.waitForSelector("#sheet a[download]", { timeout: 30000 });
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#sheet a[download]")]); r.x = unzip(fs.readFileSync(await dl.path()));
    f(r); check(!s.errors.length, "no errors: " + s.errors.join());
  } finally { await s.close(); }
};
module.exports = async () => {
  await run("2027-03-28T08:00:00Z", ["2027-02-10", "2027-03-10", "2027-03-31"], "az", (r) => {
    check(r.n === "2", "the tile counts the whole month as before: " + r.n); check(/^= 1$/.test(r.d), "one cancelled up to today, one in February — equal: " + r.d);
    check(/bugünə qədərki ləğvləri \(1\)/.test(r.note), "explained: " + r.note); check(r.x.includes("«Ləğv»: bugünə qədər 1, qarşıdakı günlərdə 1"), "the file says it too"); });
  await run("2027-03-31T08:00:00Z", ["2027-02-10", "2027-03-10", "2027-03-31"], "ru", (r) => {
    check(r.n === "2" && /100%/.test(r.d) && !/Стрелка у/.test(r.note), "the last day: all of them are compared, no extra line: " + r.d + " " + r.note); check(!r.x.includes("на предстоящие дни"), "none in the file either"); });
  await run("2027-03-10T08:00:00Z", ["2027-02-10", "2027-03-10", "2027-03-31"], "ru", (r) => check(/^= 1$/.test(r.d) && r.x.includes("«Отмена»: по сегодня — 1, на предстоящие дни — 1"), "a cut month as before, Russian: " + r.d));
};
