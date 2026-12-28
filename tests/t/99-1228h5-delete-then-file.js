// 28.12 (statistics, helper 5): a booking deleted by mistake («Tamamilə sil») waits 5 s for «Geri al» on this phone. An Excel / PDF
// file made in those seconds read the server's rows and still counted it: screen «Yazdı 1», file «Yazdı 2» — and it stayed
// so in the ready file. After «Geri al» the booking is in the file again.
const zlib = require("zlib"), L = require("../lib"), { check } = L;
function unzip(buf) { const files = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) { const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + nlen).toString(), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize);
    files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize; }
  return files; }
module.exports = async () => {
  const t = "2027-01-02", db = L.seed(), a = db.appts[0]; db.appts.length = 0;
  for (const [n, h] of [["Qalan Pasiyent", "10:00"], ["Səhv Yazılan", "12:00"]]) db.appts.push(Object.assign({}, a, { id: L.uuid(), name: n, phone: "050 234 56 7" + db.appts.length, date: t, time: h, duration: 60, status: "wait", created_by: L.AGENT, created_at: t + "T05:00:00Z", updated_at: t + "T05:00:00Z" }));
  const s = await L.open(L.OWNER, { db, clock: t + "T06:30:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(20000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]'); await L.goSec(p, "cweek"); await p.waitForTimeout(500);
    const yaz = () => p.evaluate(() => +document.querySelector("#main .pertot b").textContent);
    const file = async () => { await p.locator("#sheet a[download]").waitFor(); const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#sheet a[download]")]);
      const z = unzip(require("fs").readFileSync(await dl.path())), m = /<t xml:space="preserve">Yazdı<\/t><\/is><\/c><c r="B\d+" s="4"><v>(\d+)<\/v>/.exec(z["xl/worksheets/sheet2.xml"]); return m ? +m[1] : null; };
    check(await yaz() === 2, "two written this week: " + await yaz());
    await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(400); await p.click('#main [data-act="view-appt"][data-id="' + db.appts[1].id + '"]'); await p.locator('#sheet [data-act="del-appt"]').waitFor();
    await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(1200); await p.click('#sheet [data-act="del-appt"]'); await p.waitForTimeout(300);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(400);
    check(await yaz() === 1, "the deleted one is not on the screen: " + await yaz());
    await p.click('[data-act="xls"]'); const f1 = await file();
    check(f1 === 1, "Excel «Yazdı» = screen 1, file " + f1);
  } finally { await s.close(); }
};
