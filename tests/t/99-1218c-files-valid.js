// 18.12 (c6, exported files): every file the app makes is checked with real tools — the Excel file (zip test, every
// XML part well-formed, openpyxl opens it, no overlapping merges, sheet names legal, style counts right, LibreOffice
// reads it), the PDF (qpdf --check, A4 pages, the page count the window says) and the contacts file (vCard 3.0: CRLF,
// «,» «;» «\» escaped, one TEL per card, UTF-8 names). Tools that are not installed are skipped (said in the log).
// The bug fixed: a change of the statistics WHILE the file was being made (an old phone draws the PDF for 10–20 s) was
// dropped — the window kept a file older than the screen though it says «nə dəyişsə, fayl dərhal yenidən hazırlanır».
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const L = require("../lib");
const { check } = L;
const has = (t) => { try { cp.execSync("command -v " + t, { stdio: "ignore", shell: "/bin/sh" }); return true; } catch (e) { return false; } };
const run = (cmd, args, opt) => cp.execFileSync(cmd, args, Object.assign({ encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 }, opt || {}));
const PY = `
import sys, zipfile, re, openpyxl
from openpyxl.utils import range_boundaries
f=sys.argv[1]; z=zipfile.ZipFile(f); bad=[]
wb=openpyxl.load_workbook(f)
names=[ws.title for ws in wb]
if len(set(n.lower() for n in names))!=len(names): bad.append("duplicate sheet names")
for n in names:
    if len(n)>31 or re.search(r'[\\[\\]:*?/\\\\]',n) or n.startswith("'") or not n.strip(): bad.append("bad sheet name "+n)
for i,ws in enumerate(wb):
    rs=[range_boundaries(str(r)) for r in ws.merged_cells.ranges]
    for a in range(len(rs)):
        for b in range(a+1,len(rs)):
            x,y=rs[a],rs[b]
            if not (x[2]<y[0] or y[2]<x[0] or x[3]<y[1] or y[3]<x[1]): bad.append("%s: merges overlap %s %s"%(ws.title,x,y))
    raw=z.read("xl/worksheets/sheet%d.xml"%(i+1)).decode()
    if "<cols></cols>" in raw: bad.append(ws.title+": empty <cols>")
st=z.read("xl/styles.xml").decode()
for tag,inner in [("cellXfs","xf"),("fonts","font"),("fills","fill"),("borders","border"),("numFmts","numFmt")]:
    m=re.search(r'<%s count="(\\d+)">(.*?)</%s>'%(tag,tag),st)
    if m and int(m.group(1))!=len(re.findall(r'<%s[ >/]'%inner,m.group(2))): bad.append(tag+" count wrong")
print("BAD:"+" | ".join(bad) if bad else "OK %d"%len(names))
`;
module.exports = async () => {
  const db = L.seed(); db.appts = [];
  const t = "2026-12-17", names = ["Səbinə Əliyeva", "Gülər, Həsənova; ş", "Ирина «Петрова» & <Co>", 'Back \\ "q"', "Çox uzun ad ".repeat(8).trim()];
  for (let i = 0; i < 40; i++) { const d = L.uuid(), day = new Date(Date.parse(t) - (i % 20) * 864e5).toISOString().slice(0, 10);
    db.appts.push({ id: d, reader_id: i % 2 ? L.R1 : L.R2, date: day, time: String(9 + (i % 9)).padStart(2, "0") + ":00", duration: 60, name: names[i % names.length], phone: "050 2" + String(i % names.length).padStart(2, "0") + " 11 22", price: 50, share: 0, status: i % 7 === 3 ? "cancel" : "wait", note: "", settled: false, service: i % 3 ? "Ruqya" : "Hicamə", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: day + "T06:00:00Z", updated_at: day + "T06:00:00Z" }); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "c6files-"));
  const s = await L.open(L.OWNER, { db, rt: true, clock: "2026-12-17T09:00:00Z", viewport: { width: 390, height: 844 } });
  try {
    const p = s.page;
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 30000 }); await p.waitForTimeout(2000);
    await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(600);
    const grab = async (sel) => { const [d] = await Promise.all([p.waitForEvent("download"), p.click(sel)]); const f = path.join(dir, d.suggestedFilename()); fs.copyFileSync(await d.path(), f); return f; };
    // 1. Excel
    await p.click('[data-act="xls"]'); await p.locator('#sheet a.primary[download$=".xlsx"]').waitFor({ timeout: 30000 });
    const xf = await grab('#sheet a.primary[download$=".xlsx"]');
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    if (has("unzip")) check(/No errors detected/.test(run("unzip", ["-t", xf])), "unzip -t: the xlsx zip is sound");
    else console.log("    (unzip not installed — skipped)");
    if (has("unzip") && has("xmllint")) {
      const xd = path.join(dir, "x"); fs.mkdirSync(xd); run("unzip", ["-q", xf, "-d", xd]);
      const parts = []; const walk = (d) => fs.readdirSync(d).forEach((n) => { const q = path.join(d, n); if (fs.statSync(q).isDirectory()) walk(q); else parts.push(q); });
      walk(xd); check(parts.length >= 10, "xlsx parts: " + parts.length);
      for (const q of parts) { let ok = true; try { run("xmllint", ["--noout", q]); } catch (e) { ok = false; } check(ok, "xmllint: well-formed " + path.relative(xd, q)); }
    } else console.log("    (xmllint not installed — skipped)");
    let py = null; try { run("python3", ["-I", "-c", "import openpyxl"]); py = true; } catch (e) { console.log("    (python3 openpyxl not installed — skipped)"); }
    if (py) { const pf = path.join(dir, "chk.py"); fs.writeFileSync(pf, PY); const o = run("python3", ["-I", pf, xf]).trim(); check(/^OK 6$/.test(o), "openpyxl: " + o); }
    if (has("soffice")) {
      const lo = path.join(dir, "lo"); try { run("soffice", ["--headless", "-env:UserInstallation=file://" + path.join(dir, "lou"), "--convert-to", "csv", "--outdir", lo, xf], { timeout: 180000 }); } catch (e) {}
      const csv = fs.existsSync(lo) ? fs.readdirSync(lo).map((n) => fs.readFileSync(path.join(lo, n), "utf8")).join("") : "";
      check(/Bugün — /.test(csv) && /Ümumi cədvəl/.test(csv), "LibreOffice opens the xlsx: " + csv.slice(0, 120));
    } else console.log("    (LibreOffice not installed — skipped)");
    // 2. PDF; a booking written on another phone WHILE the PDF is drawn (the fonts' wait held open) makes it again
    await p.evaluate(() => { window.__gate = new Promise((r) => { window.__open = r; }); Object.defineProperty(document.fonts, "ready", { configurable: true, get: () => window.__gate }); });
    await p.click('[data-act="pdf"]'); await p.waitForTimeout(1500);
    check(!(await p.locator('#sheet a.primary[download$=".pdf"]').count()), "(the PDF is still being made)");
    const nb = { id: L.uuid(), reader_id: L.R1, date: t, time: "18:00", duration: 60, name: "Yeni Biri", phone: "050 999 88 77", price: 50, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: "2026-12-17T08:59:00Z", updated_at: "2026-12-17T08:59:00Z" };
    s.db.appts.push(nb); s.ctl.rt("INSERT", "appts", Object.assign({}, nb), null); await p.waitForTimeout(800);
    await p.evaluate(() => window.__open());
    await p.locator('#sheet a.primary[download$=".pdf"]').waitFor({ timeout: 30000 });
    const q = (x) => +((/(\d+) qəbul/.exec(x) || [])[1]);
    const q0 = q(await p.$eval("#sheet", (x) => x.innerText));
    let q1 = q0; for (let i = 0; i < 40 && q1 === q0; i++) { await p.waitForTimeout(300); const a = p.locator('#sheet a.primary[download$=".pdf"]'); if (await a.count()) q1 = q(await p.$eval("#sheet", (x) => x.innerText)); }
    check(q1 === q0 + 1, "the change that came while the PDF was made is in the file: first " + q0 + " bookings, then " + q1);
    const txt = await p.$eval("#sheet", (x) => x.innerText), pages = +((/(\d+) səhifə/.exec(txt) || [])[1]);
    const pf = await grab('#sheet a.primary[download$=".pdf"]');
    const buf = fs.readFileSync(pf), all = buf.toString("latin1");
    check(all.startsWith("%PDF-1.4") && /%%EOF\n$/.test(all), "PDF head and end");
    check((all.match(/\/Type \/Page\b/g) || []).length === pages, "the PDF has the pages the window says: " + pages);
    if (has("qpdf")) { let o = ""; try { o = run("qpdf", ["--check", pf]); } catch (e) { o = String(e.stdout || e); } check(/No syntax or stream encoding errors/.test(o), "qpdf --check: " + o.slice(-200)); }
    else console.log("    (qpdf not installed — skipped)");
    if (has("pdfinfo")) { const o = run("pdfinfo", [pf]); check(new RegExp("Pages:\\s+" + pages + "\\b").test(o) && /595\.28 x 841\.89 pts \(A4\)/.test(o), "pdfinfo: A4, " + pages + " pages: " + o.replace(/\n/g, " ").slice(0, 300)); }
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // 3. contacts file (vCard 3.0)
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1200);
    const b = p.locator('[data-act="contacts-all"]'); await b.click(); await p.waitForTimeout(900);
    const vf = await grab('[data-act="contacts-all"]'), vb = fs.readFileSync(vf), v = vb.toString("utf8");
    check(Buffer.from(v, "utf8").equals(vb), "vcf is UTF-8");
    check(!/[^\r]\n/.test(v) && v.endsWith("\r\n"), "vcf lines end with CRLF");
    const cards = v.split("END:VCARD\r\n").filter(Boolean);
    check(cards.length === names.length + 1, "one card per number: " + cards.length);
    for (const c of cards) {
      check(/^BEGIN:VCARD\r\nVERSION:3\.0\r\n/.test(c) && (c.match(/^TEL[;:]/gm) || []).length === 1 && (c.match(/^FN:/gm) || []).length === 1, "card shape: " + JSON.stringify(c));
      const fn = /^FN:(.*)$/m.exec(c)[1];
      check(!/(^|[^\\])(\\\\)*[,;]/.test(fn), "«,» and «;» are escaped in FN: " + fn);
    }
    check(/FN:Gülər\\, Həsənova\\; ş\r\n/.test(v) && /FN:Back \\\\ "q"\r\n/.test(v) && /FN:Ирина «Петрова» & <Co>\r\n/.test(v) && /FN:Səbinə Əliyeva\r\n/.test(v), "names kept with Azerbaijani and Russian letters, escaped right");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} }
};
