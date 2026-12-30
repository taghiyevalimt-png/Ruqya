// 28.12 (statistics, helper k4): someone looked three weeks back with ‹, then pressed «Bu ay» (or «Bu həftə») again and made the Excel file:
// its «Keçən həftə» sheet was still that old week, though nothing on the screen said so. The file takes an older week only
// while that week is on the screen; otherwise «Keçən həftə» is the last finished week. The same for «Keçən ay».
const zlib = require("zlib"), L = require("../lib"), { check } = L;
function unzip(buf) { const files = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) { const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + nlen).toString(), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize);
    files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize; }
  return files; }
module.exports = async () => {
  const s = await L.open(L.OWNER, { clock: "2027-01-02T08:00:00Z" });
  try {
    const p = s.page; p.setDefaultTimeout(20000); await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="stats"]');
    const title = async (n) => { await p.click('[data-act="xls"]'); await p.locator("#sheet a[download]").waitFor(); const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#sheet a[download]")]);
      const z = unzip(require("fs").readFileSync(await dl.path())); await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500); return /<t xml:space="preserve">([^<]*)<\/t>/.exec(z["xl/worksheets/sheet" + n + ".xml"])[1]; };
    const back = async (act, k) => { for (let i = 0; i < k; i++) { await p.click('#main .sthead [data-act="' + act + '"][data-n="-1"]'); await p.waitForTimeout(250); } };
    const chip = async (id) => { await p.click('#top [data-act="st-sec"][data-id="' + id + '"]'); await p.waitForTimeout(400); };
    await chip("cweek"); await back("st-wnav", 3);
    const old = await title(3); check(/12 dekabr – 18 dekabr/.test(old), "an older week on the screen is the one in the file (as before): " + old);
    await chip("cmonth"); const w = await title(3); check(/26 dekabr – 1 yanvar 2027/.test(w), "«Bu ay» on the screen: «Keçən həftə» of the file is the last finished week: " + w);
    await back("st-mnav", 2); const m0 = await title(5); check(/1 noyabr – 30 noyabr/.test(m0), "an older month on the screen is in the file: " + m0);
    await chip("cweek"); const m = await title(5); check(/1 dekabr – 31 dekabr/.test(m), "«Bu həftə» on the screen: «Keçən ay» is the last finished month: " + m);
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
