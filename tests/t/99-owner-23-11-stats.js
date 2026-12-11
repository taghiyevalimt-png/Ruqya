// Owner 23.11: «Məhsul satışları statistikasını iki yerə böl … pul statistikasından xidmətləri sil … pul və məhsul
// statistikasına "bu gün" əlavə et, hansı ki ancaq tətbiqdə görsənəcək … "bu gün" statistikalarında dünənə də baxmaq olsun …
// exceldə görsənməyəcək». Synthetic data only.
const zlib = require("zlib");
const { open, check, OWNER, AGENT, SPEC, seed, bakuToday, uuid, goSec } = require("../lib");
function unzip(buf) { const files = {}; let i = 0; while (buf.readUInt32LE(i) === 0x04034b50) { const method = buf.readUInt16LE(i + 8), csize = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
  const name = buf.slice(i + 30, i + 30 + nlen).toString(), data = buf.slice(i + 30 + nlen + xlen, i + 30 + nlen + xlen + csize); files[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8"); i += 30 + nlen + xlen + csize; } return files; }
function dayBefore(d) { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); }
module.exports = async () => {
  const db = seed(), t = bakuToday(), y = dayBefore(t), now = new Date().toISOString(), PID = "cccccccc-0000-4000-8000-000000000019";
  db.products = [{ id: PID, name: "Misvak", price: 5, archived: false, sort: 1, created_at: now }];
  db.product_sales = [
    { id: uuid(), date: t, product_id: PID, qty: 1, price: 5, amount: 5, names: "Misvak", created_by: SPEC, created_at: now },
    { id: uuid(), date: y, product_id: PID, qty: 3, price: 5, amount: 15, names: "Misvak", created_by: AGENT, created_at: now },
  ];
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    await p.click('#tabs [data-tab="stats"]');
    const txt = (sel) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; }, sel);
    const back = '#main .sthead [data-act="st-tday"][data-n="-1"]', fwd = '#main .sthead [data-act="st-tday"][data-n="1"]';
    // (07.12: the «Məhsul» part is gone — Kassa removed by the owner)
    // main «Bu gün» section can go to yesterday too
    await p.click('#top [data-act="st-sec"][data-id="today"]'); await p.waitForTimeout(200);
    await p.click(back); await p.waitForTimeout(200);
    check(/Dünən/.test(await txt("#main .sthead")), "main «Bu gün»: ‹ shows yesterday");
    // 10.12 (owner): ‹ goes back through the last week, not only to yesterday (99-1210-stats-week.js)
    check(!(await p.locator(back).isDisabled()), "10.12: further back than yesterday too");
    await p.click(fwd); await p.waitForTimeout(200);
    check(/Bugün/.test(await txt("#main .sthead")) && await p.locator(fwd).isDisabled(), "› back to today, no going past today");
    // Excel: owner 11.12 — «всё что есть в статистике, и в Excel»: a «Bugün» sheet (today and the days back)
    await goSec(p, "week"); await p.waitForTimeout(200);
    await p.click('[data-act="xls"]'); await p.waitForSelector("a[download]", { timeout: 15000 });
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("a[download]")]);
    const x = unzip(require("fs").readFileSync(await dl.path())), all = Object.keys(x).filter((k) => /^xl\/(worksheets|sharedStrings|workbook)/.test(k)).map((k) => x[k]).join("");
    check(/<sheet name="Bugün"/.test(x["xl/workbook.xml"]), "Excel has the «Bugün» sheet (owner 11.12)");
    check(!/Məhsul/.test(all), "Excel: no «Məhsul» (Kassa removed 07.12)");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
