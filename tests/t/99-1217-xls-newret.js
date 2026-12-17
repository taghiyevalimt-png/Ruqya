// 17.12 (seven-way bug hunt, files reviewer): Excel and PDF «Yeni pasiyent» / «Qayıdan» differed from the screen while
// a patient's earlier visit lay between the screen's window start and 06.11.2026 (the file read bookings only from then):
// screen «1 new, 1 returning», file «2 new, 0 returning». Now the file reads from wherever the screen's data starts.
const zlib = require("zlib");
const L = require("../lib");
const { check } = L;
function unzip(buf) { const files = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) { const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + nlen).toString(), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize);
    files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize; }
  return files; }
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  const add = (d, name, ph) => db.appts.push({ id: L.uuid(), reader_id: L.R1, date: d, time: "10:00", duration: 60, name, phone: ph, price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: d + "T05:00:00Z", updated_at: d + "T05:00:00Z" });
  add("2026-10-30", "Köhnə Pasiyent", "050 777 11 22");
  add("2026-12-16", "Köhnə Pasiyent", "050 777 11 22");
  add("2026-12-16", "Yeni Biri", "050 777 33 44");
  const s = await L.open(L.OWNER, { db, clock: "2026-12-17T08:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(2000);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400); await L.goSec(p, "cweek"); await p.waitForTimeout(800);
    const scr = await p.evaluate(() => [...document.querySelectorAll("#main .newret b")].map((b) => b.textContent.trim()));
    await p.click('[data-act="xls"]'); await p.waitForSelector("a[download]", { timeout: 20000 });
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("a[download]")]);
    const X = unzip(require("fs").readFileSync(await dl.path()));
    const names = [...X["xl/workbook.xml"].matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
    const sh = X["xl/worksheets/sheet" + (names.indexOf("Bu həftə") + 1) + ".xml"] || "";
    const rows = [...sh.matchAll(/<row [^>]*>(.*?)<\/row>/g)].map((r) => [...r[1].matchAll(/<c [^>]*?(?:\/>|>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([^<]*)<\/t><\/is>)<\/c>)/g)].map((m) => (m[1] != null ? m[1] : m[2] != null ? m[2] : "")));
    const get = (lab) => { const r = rows.find((x) => x[0] === lab); return r ? String(r[1]) : null; };
    check(scr[0] === "1" && scr[1] === "1", "(the screen: 1 new, 1 returning: " + JSON.stringify(scr) + ")");
    check(get("Yeni pasiyent") === "1" && get("Qayıdan") === "1", "the file has the screen's numbers: new " + get("Yeni pasiyent") + ", returning " + get("Qayıdan"));
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
