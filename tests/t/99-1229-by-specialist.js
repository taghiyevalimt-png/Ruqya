// 29.12 (owner): «какому специалисту сколько написали и сколько из них удачно» — an admin's «Statistika» has «Mütəxəssislər üzrə»:
// every specialist with Yazdı (by the day written, cancelled too), Uğurlu / Ləğv (by the session's day) and the successful share.
// Checked against an own count over random bookings, against «Kim neçə seans yazıb», the service filter, the copy, Excel; only admins see it.
const zlib = require("zlib"), fs = require("fs");
const { open, check, seed, OWNER, AGENT, SPEC, R1, R2, bakuToday, uuid } = require("../lib");
function unzip(buf) { const f = {}; let i = 0; while (buf.readUInt32LE(i) === 0x04034b50) { const m = buf.readUInt16LE(i + 8), c = buf.readUInt32LE(i + 18), n = buf.readUInt16LE(i + 26), x = buf.readUInt16LE(i + 28), d = buf.slice(i + 30 + n + x, i + 30 + n + x + c); f[buf.slice(i + 30, i + 30 + n).toString()] = (m === 8 ? zlib.inflateRawSync(d) : d).toString("utf8"); i += 30 + n + x + c; } return f; }
module.exports = async () => {
  const t = bakuToday(), clock = t + "T08:00:00Z", db = seed(), base = db.appts[0]; db.appts = [];   // 12:00 in Baku
  let sd = 7; const rnd = (n) => (sd = (sd * 16807) % 2147483647) % n;
  const add = (o) => db.appts.push(Object.assign({}, base, { id: uuid(), service: "Ruqya", follow: 0, status: "wait", duration: 60 }, o));
  for (let i = 0; i < 160; i++) {
    const d = -rnd(20) + 6, w = Math.min(0, d - rnd(8)), st = ["wait", "wait", "wait", "cancel", "noshow"][rnd(5)], at = bakuToday(w) + "T0" + rnd(8) + ":10:00Z";
    add({ reader_id: rnd(3) ? R1 : R2, date: bakuToday(d), time: String(6 + rnd(16)).padStart(2, "0") + ":" + ["00", "30"][rnd(2)], name: "P" + i, phone: "05023456" + String(10 + (i % 80)), status: st, follow: st === "cancel" && !rnd(4) ? 3 : 0, service: ["Ruqya", "Hicama"][rnd(2)], created_by: [AGENT, OWNER, SPEC][rnd(3)], created_at: at, updated_at: at });
  }
  add({ reader_id: R1, date: t, time: "20:30", name: "Rezerv", phone: "0502345699", status: "hold", hold_until: bakuToday(2) + "T08:00:00Z", created_by: AGENT, created_at: t + "T05:00:00Z", updated_at: t + "T05:00:00Z" });
  const names = { [R1]: db.readers.find((x) => x.id === R1).name, [R2]: db.readers.find((x) => x.id === R2).name };
  const nowMin = 12 * 60, mins = (x) => +x.slice(0, 2) * 60 + +x.slice(3), bk = (iso) => new Date(Date.parse(iso) + 4 * 3600e3).toISOString().slice(0, 10);
  const own = (s, e, sv) => { const o = {}; for (const id of [R1, R2]) { const x = { a: 0, b: 0, d: 0 };
      for (const a of db.appts) { if (a.reader_id !== id || a.status === "hold" || (sv && a.service !== sv)) continue; const sold = a.status === "cancel" && a.follow === 3, gone = !sold && a.status !== "wait", over = a.date < t || (a.date === t && mins(a.time) + a.duration <= nowMin), c = bk(a.created_at);
        if (c >= s && c <= e) x.a++; if (a.date >= s && a.date <= e) { if (gone) x.d++; else if (over) x.b++; } }
      o[names[id]] = [x.a, x.b, x.d, x.b + x.d ? Math.round(x.b * 100 / (x.b + x.d)) + "%" : "—"].join("|"); } return o; };
  const read = (p) => p.evaluate(() => { const c = (tr) => [...tr.cells].map((x) => x.textContent.trim()), b = document.querySelector('[data-st^="read-"]'), q = document.querySelector('[data-st^="sess-"] tfoot tr'), h = [...document.querySelectorAll('[data-st^="sess-"] thead th')].map((x) => x.getAttribute("data-full")); return b && { rows: [...b.querySelectorAll("tbody tr")].map(c), foot: c(b.querySelector("tfoot tr")), sess: q && c(q).map((v, i) => [h[i], v]), why: !!document.querySelector(".stread"), wide: document.documentElement.scrollWidth - innerWidth, cut: b.querySelector(".sttw").scrollWidth - b.querySelector(".sttw").clientWidth }; });
  const dow = new Date(t + "T00:00:00Z").getUTCDay(), sat = bakuToday(-((dow + 1) % 7)), fri = new Date(Date.parse(sat) + 6 * 864e5).toISOString().slice(0, 10), lsat = new Date(Date.parse(sat) - 7 * 864e5).toISOString().slice(0, 10), lfri = new Date(Date.parse(sat) - 864e5).toISOString().slice(0, 10);
  for (const lang of ["az", "ru"]) {
    const s = await open(OWNER, { db: JSON.parse(JSON.stringify(db)), lang, clock, viewport: { width: 320, height: 640 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(600);
      const cmp = async (what, a, b, sv) => { const x = await read(p); check(x, what + ": the table is there"); const w = own(a, b, sv), T = [0, 0, 0];
        for (const n in w) { const r = x.rows.find((y) => y[0] === n); check(r && r.slice(1).join("|") === w[n], what + ", " + n + ": " + (r && r.slice(1).join("|")) + " instead of " + w[n]); w[n].split("|").slice(0, 3).forEach((v, i) => T[i] += +v); }
        check(x.foot.slice(1, 4).join("|") === T.join("|"), what + ", total: " + x.foot + " instead of " + T);
        for (const [n, v] of x.sess.slice(1, -1)) check(w[n].split("|")[0] === v, what + ": «Yazdı» = the bottom row of «Kim neçə seans yazıb», " + n);
        check(x.why && x.wide <= 0 && x.cut <= 1, what + ": the explanation is there, nothing is cut at 320 px: " + JSON.stringify([x.why, x.wide, x.cut])); return x; };
      await p.click('#top [data-act="st-sec"][data-id="today"]'); await p.waitForTimeout(400); await cmp(lang + " today", t, t);
      await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(400); await cmp(lang + " this week", sat, fri);
      await p.click('[data-act="st-wnav"][data-n="-1"]'); await p.waitForTimeout(500); const lw = await cmp(lang + " last week", lsat, lfri);
      await p.context().grantPermissions(["clipboard-read", "clipboard-write"]); await p.click('[data-st^="read-"] [data-act="st-copy-t"]'); await p.waitForTimeout(300); const text = await p.evaluate(() => navigator.clipboard.readText()), r0 = lw.rows[0];
      check(text.includes(lang === "ru" ? r0[0] + " - " : r0[0] + " - " + r0[1] + " yazdı, " + r0[2] + " uğurlu, " + r0[3] + " ləğv, uğurlu payı " + r0[4]) && text.includes((lang === "ru" ? "доля успешных " : "uğurlu payı ") + r0[4]), "the copy: " + text);
      const svc = p.locator('[data-act="st-svc"][data-id="Hicama"]'); if (await svc.count()) { await svc.first().click(); await p.waitForTimeout(500); await cmp(lang + " last week, Hicama", lsat, lfri, "Hicama"); await svc.first().click(); await p.waitForTimeout(400); } else check(false, "the service filter was not found");
      if (lang === "ru") check(/По специалистам/.test(await p.textContent("#main")) && !/Mütəxəssislər üzrə|Uğurlu payı/.test(await p.innerText("#main")), "Russian texts");
      else {
        await p.click('[data-act="xls"]'); await p.waitForSelector("a[download]", { timeout: 30000 }); const [dl] = await Promise.all([p.waitForEvent("download"), p.click("a[download]")]);
        const x = unzip(fs.readFileSync(await dl.path())), wb = [...x["xl/workbook.xml"].matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]), sh = x["xl/worksheets/sheet" + (wb.indexOf("Keçən həftə") + 1) + ".xml"];
        const cells = [...sh.matchAll(/<c [^>]*>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([^<]*)<\/t><\/is>)<\/c>/g)].map((m) => m[1] || m[2]), i = cells.indexOf("Mütəxəssislər üzrə");
        check(i > 0 && cells.slice(i + 6, i + 11).join("|") === r0.join("|"), "Excel, last week: " + cells.slice(i, i + 12).join("|"));
      }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  for (const who of [AGENT, SPEC]) { const s = await open(who, { db: JSON.parse(JSON.stringify(db)), clock }); try { const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="stats"]'); await p.waitForTimeout(500); await p.click('#top [data-act="st-sec"][data-id="cweek"]'); await p.waitForTimeout(500);
      check(await p.locator('[data-st^="sess-"],[data-st^="spag-"]').count() > 0 && !(await p.locator('[data-st^="read-"],.stread').count()), "only admins see the table"); } finally { await s.close(); } }
};
