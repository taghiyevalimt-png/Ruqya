// 01.01.2027 (r8): every screen and window of the three roles on a database as big as the real one (live-data.js). The owner saw names broken
// into columns of letters with nine specialists while the checks had two. Looked for: a word broken inside, a page or a window wider than
// the phone, text cut without «…», texts on top of each other, Azerbaijani words left in the Russian text.
//   node tests/live-scan.js [widths=390 or 390x440] [looks=sand,night-ru] [roles=admin,agent,spec] [shots folder]
const { open, OWNER, AGENT, SPEC } = require("./lib");
const { live, CLOCK, SPECS, AGENTS, FIRST, LAST } = require("./live-data");
const PROBE = (arg) => {
  const out = [], ov = document.getElementById("overlay"), root = ov && !ov.hidden ? document.getElementById("sheet") : document.body, lines = [];
  const where = (e) => { const c = e.closest("[data-act]"), k = e.closest("table,.card,.pay,.reader,.chips,.sthead") || e; return (c ? c.dataset.act + " " : "") + e.tagName.toLowerCase() + "." + String(e.className.baseVal == null ? e.className : "").trim().split(/\s+/)[0] + (k !== e ? " in ." + String(k.className).split(/\s+/).slice(0, 2).join(".") : ""); };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), rg = document.createRange(); let n;
  while ((n = w.nextNode())) {
    const e = n.parentElement, tx = n.data; if (!tx.trim() || /^(SCRIPT|STYLE|OPTION|TEXTAREA|TITLE)$/.test(e.tagName)) continue;
    const cs = getComputedStyle(e); if (cs.visibility === "hidden" || cs.display === "none") continue;
    rg.selectNodeContents(n); const all = rg.getBoundingClientRect(); if (all.width < 2 || all.height < 2) continue;
    if (cs.clip !== "auto" || (e.closest(".sr") !== null)) continue;
    const vert = cs.writingMode !== "horizontal-tb";
    // a word: letters and digits with no place to break between them
    const re = /[^\s\-\u2013\u2014\/\u00b7,.:;()+\u200b|@]+/g; let m;
    while (!vert && (m = re.exec(tx))) { if (m[0].length < 2) continue; rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0.5); if (rs.length > 1 && Math.abs(rs[0].top - rs[rs.length - 1].top) > 4) out.push("BROKEN «" + m[0] + "» " + where(e)); }
    if (arg.ru) { const s = tx.replace(arg.names, " "); const z = /[A-Za-z]*[əğışçöüƏĞİŞÇÖÜ][A-Za-zəğışçöüƏĞİŞÇÖÜ]*/.exec(s); if (z && !e.closest("[lang],textarea")) out.push("AZ «" + tx.trim().slice(0, 50) + "» " + where(e)); }
    rg.selectNodeContents(n); for (const r0 of rg.getClientRects()) { let r = { left: r0.left, right: r0.right, top: r0.top, bottom: r0.bottom };   // only what is seen: cut by every scrolling or clipping parent
      for (let a = e; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a); if (o.overflowX !== "visible" || o.overflowY !== "visible") { const q = a.getBoundingClientRect(); r = { left: Math.max(r.left, q.left), right: Math.min(r.right, q.right), top: Math.max(r.top, q.top), bottom: Math.min(r.bottom, q.bottom) }; } }
      if (r.right - r.left > 2 && r.bottom - r.top > 4) lines.push([r, e, tx.trim().slice(0, 24)]); }
  }
  for (const e of root.querySelectorAll("*")) { const cs = getComputedStyle(e); if (!e.clientWidth || cs.visibility === "hidden" || e.closest("svg") || e.matches(".vh,.fab,.fabt")) continue;
    if (e.scrollWidth > e.clientWidth + 2) { if (/auto|scroll/.test(cs.overflowX) && e.tagName !== "TEXTAREA") out.push("SCROLLS " + where(e) + " " + (e.id ? "#" + e.id : "") + " +" + (e.scrollWidth - e.clientWidth));
      else if (/hidden|clip/.test(cs.overflowX) && e.textContent.trim() && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) out.push((cs.textOverflow === "ellipsis" ? "ELLIPSIS " : "CUT ") + "«" + e.textContent.trim().slice(0, 30) + "» " + where(e) + " " + e.scrollWidth + ">" + e.clientWidth); } }
  // 02.01.2027: a hint or a value of a field that does not fit its field; a control of a window out of the phone
  const cv = document.createElement("canvas").getContext("2d");
  for (const e of root.querySelectorAll("input,select")) { if (!e.clientWidth || /^pk-/.test(e.id) || /^(checkbox|radio|color|range|date|time|hidden)$/.test(e.type)) continue; const cs = getComputedStyle(e), t = e.tagName === "SELECT" ? (e.selectedOptions[0] || {}).text || "" : e.value || e.placeholder || ""; cv.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    const wd = cv.measureText(t).width + (parseFloat(cs.letterSpacing) || 0) * t.length, rm = e.offsetWidth - ["borderLeftWidth", "borderRightWidth", "paddingLeft", "paddingRight"].reduce((a, k) => a + parseFloat(cs[k]), 0); if (wd > rm + 1 && cs.textOverflow !== "ellipsis") out.push((e.tagName === "SELECT" ? "SELECT CUT «" : e.value ? "VALUE CUT «" : "HINT CUT «") + t.slice(0, 60) + "» " + where(e) + (e.id ? "#" + e.id : "") + " " + Math.round(wd) + ">" + Math.round(rm)); }
  if (root.id === "sheet" && !(root.getAnimations && root.getAnimations().length)) { const q = root.getBoundingClientRect(); if (q.top < -1 || q.bottom > innerHeight + 1) out.push("WINDOW OUT top " + Math.round(q.top) + " bottom " + Math.round(q.bottom) + " of " + innerHeight); const x = root.querySelector('[data-act="close"]'); if (x) { const r = x.getBoundingClientRect(); if (r.width && root.scrollTop < 2 && (r.top < 0 || r.bottom > innerHeight)) out.push("CLOSE OUT"); } }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push("PAGE WIDER +" + (document.documentElement.scrollWidth - innerWidth));
  // texts of different elements on top of each other (not the blocks of the calendar, not under fixed bars)
  const fixed = (e) => e.closest("#top,#tabs,#fab,.cal-head,#toast,.nowline,#cal,.primary"); const L = lines.filter((x) => !fixed(x[1])).sort((a, b) => a[0].top - b[0].top);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && L[j][0].top < L[i][0].bottom - 3; j++) { const a = L[i][0], b = L[j][0]; if (L[i][1] === L[j][1] || L[i][1].contains(L[j][1]) || L[j][1].contains(L[i][1]) || (L[i][1].parentElement === L[j][1].parentElement && /^inline$/.test(getComputedStyle(L[i][1]).display + getComputedStyle(L[j][1]).display.slice(6)))) continue;
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 3 && y > 5) { const p1 = getComputedStyle(L[i][1]).position, p2 = getComputedStyle(L[j][1]).position; if (p1 === "sticky" || p2 === "sticky") continue; out.push("TEXTS OVERLAP «" + L[i][2] + "» × «" + L[j][2] + "» " + where(L[i][1])); } }
  return out;
};
const NAMES = new RegExp([].concat(SPECS, AGENTS, FIRST, LAST, ["Taleh", "Menecer", "Rezerv", "Namaz və nahar fasiləsi", "Məzuniyyət", "Dərs", "Ağrıları var.*", "Üç dəfə.*"]).filter(Boolean).sort((a, b) => b.length - a.length).map((x) => x.replace(/\./g, "\\.")).join("|"), "g");
// a busy computer: the first opening may take longer than open() waits
const again = async (f) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 2) throw e; } };
const WHO = { admin: OWNER, agent: AGENT, spec: SPEC };
async function scan(opt = {}) {
  const found = {}, fs = require("fs");
  for (const role of opt.roles || ["admin", "agent", "spec"]) for (const wh of opt.widths || [390]) for (const look of opt.looks || ["sand", "night-ru"]) {
    const w = parseInt(wh, 10), lang = /ru$/.test(look) ? "ru" : "", h = +String(wh).split("x")[1] || (w > 1000 ? 800 : w > 700 ? 1024 : 760), tag = role + " " + wh + " " + look;
    const s = await again(() => open(WHO[role], { db: live(), lang, clock: CLOCK, viewport: { width: w, height: h }, userAgent: opt.userAgent, init: [(l) => { try { localStorage.setItem("ruqya.look3", l); } catch (e) {} }, look.split("-")[0]] })), p = s.page; p.setDefaultTimeout(60000);
    let num = 0;
    const probe = async (name) => { await p.waitForTimeout(opt.wait || 450); for (const x of await p.evaluate(PROBE.toString().replace(/^/, "(") + ")({ru:" + !!lang + ",names:" + NAMES + "})")) (found[x] = found[x] || []).push(tag + " " + name);
      if (opt.shots) { const d = opt.shots + "/" + tag.replace(/ /g, "-"); fs.mkdirSync(d, { recursive: true }); await p.screenshot({ path: d + "/" + String(++num).padStart(2, "0") + "-" + name.replace(/\W+/g, "_") + ".jpg", type: "jpeg", quality: 70 }); } };
    const has = async (q) => (await p.locator(q).count()) > 0;
    const close = async () => { for (let i = 0; i < 3 && await p.evaluate(() => !document.getElementById("overlay").hidden); i++) { await p.locator('#sheet [data-act="close"]').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(300); await p.locator('#sheet [data-act="draft-drop"]').click({ timeout: 300 }).catch(() => {}); } };
    const win = async (q, name, more) => { if (!(await has(q))) return; await p.locator(q).first().click({ timeout: 4000 }).catch((e) => (found["NO CLICK " + q] = found["NO CLICK " + q] || []).push(tag)); await probe("win " + name); if (more) await more(); await close(); };
    const tab = async (t) => { await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(250); };
    try {
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
      await probe("day grid"); await win("#cal .ev:not(.brk):not(.cancel)[data-act=view-appt]", "card", async () => { if (await has('#sheet [data-act="edit-appt"]')) { await p.locator('#sheet [data-act="edit-appt"]').first().click(); await probe("win edit"); } });
      await win("#cal .ev.cancel", "card cancelled"); await win('#cal [data-act="brk-one"]', "card break");
      await win('#top [data-act="month"]', "month"); await win("#fab", "new", async () => { await p.click('#sheet [data-act="save-appt"]').catch(() => {}); await probe("win new errors"); if (await has('#sheet [data-act="kind"][data-id="brk"]')) { await p.click('#sheet [data-act="kind"][data-id="brk"]'); await probe("win new break"); } });
      await win('[data-act="free"]', "free"); await win('[data-act="daylist"]', "daylist");
      if (await has('[data-act="view"][data-id="list"]')) { await p.click('[data-act="view"][data-id="list"]'); await probe("day list"); await p.click('[data-act="view"][data-id="grid"]'); }
      await tab("stats");
      for (const sec of ["today", "cweek", "cmonth", "reg"]) if (await has('#top [data-act="st-sec"][data-id="' + sec + '"]')) { await p.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await probe("stats " + sec);
        if (sec === "cmonth") { await p.evaluate(() => { const e = document.getElementById("main"); e.scrollTop = e.scrollHeight; }); await probe("stats cmonth end"); await p.evaluate(() => { document.getElementById("main").scrollTop = 0; });
          const nav = '#main .sthead [data-act="st-mnav"][data-n="-1"]'; if (await has(nav)) { await p.locator(nav).first().click(); await probe("stats month"); }
          if (await has('#main [data-act="st-svc"][data-id="Hicama"]')) { await p.click('#main [data-act="st-svc"][data-id="Hicama"]'); await probe("stats month hicama"); await p.click('#main [data-act="st-svc"][data-id=""]'); }
          if (await has("#main [data-act=\"st-who\"]")) { for (let i = 0; i < 3; i++) await p.locator("#main [data-act=\"st-who\"][data-id]").nth(i).click(); await probe("stats month ticks off"); await p.locator('.stoffbar [data-act="st-who"]').click(); } } }
      await p.evaluate(() => { document.getElementById("main").scrollTop = 0; }); for (const q of ["xls", "pdf", "st-edit", "st-copy-one", "presets"]) await win('[data-act="' + q + '"]', q);
      await tab("patients");
      for (const sec of ["all", "mine", "hold", "cancel", "black", "conf", "lost", "nophone"]) if (await has('[data-act="p-sec"][data-id="' + sec + '"]')) { await p.click('[data-act="p-sec"][data-id="' + sec + '"]'); await probe("patients " + sec);
        if (sec === "all") await win("#plist [data-act=patient]", "patient", async () => { if (await has('#sheet [data-act="blk-open"]')) { await p.locator('#sheet [data-act="blk-open"]').first().click(); await probe("win block"); } }); }
      await win('[data-act="pf-open"]', "filter"); await win('[data-act="dups"]', "dups");
      await tab("reg"); await probe("reg"); await win('#main [data-act="reg-del"]', "reg del"); await win('[data-act="reg-vis"]', "reg who");
      if (await has('#tabs [data-tab="notes"]:not([hidden])')) { await tab("notes"); await probe("notes"); await win('[data-act="nt-fold"]', "folder"); await p.locator('[data-act="nt-open"]').last().click(); await probe("notes folder"); await win('[data-act="nt-view"]', "note", async () => { await p.click('[data-act="nt-edit"]'); await probe("win note edit"); }); }
      await tab("readers");
      for (const sec of ["spec", "breaks", "staff", "view", "acc"]) { if (await has('[data-act="set-sec"][data-id="' + sec + '"]')) await p.click('[data-act="set-sec"][data-id="' + sec + '"]'); else if (sec !== "acc") continue; await probe("settings " + sec);
        for (const q of ["work", "color", "edit-reader", "new-reader", "brkgr", "new-off", "new-break", "brk-open", "edit-staff", "grants", "audit", "presets", "reg-vis", "me", "dups", "pdf", "xls"]) await win('#main [data-act="' + q + '"]', sec + " " + q, async () => { if (q === "audit" && await has('#sheet [data-act="audit-mode"]')) { await p.locator('#sheet [data-act="audit-mode"]').last().click().catch(() => {}); await probe("win audit 2"); } if (q === "grants" && await has('#sheet [data-act="grant-ed"]')) { await p.locator('#sheet [data-act="grant-ed"]').first().click(); await probe("win grants 2"); } if (q === "brkgr" && await has('#sheet [data-act="brkgr-ed"]')) { await p.locator('#sheet [data-act="brkgr-ed"]').first().click(); await probe("win brkgr 2"); } }); }
      if (s.errors.length) found["PAGE ERROR " + s.errors.join(" | ")] = [tag];
    } catch (e) { (found["STOPPED " + String(e).slice(0, 300)] = found["STOPPED " + String(e).slice(0, 300)] || []).push(tag); } finally { await s.close(); }
  }
  return found;
}
module.exports = { scan, PROBE };
if (require.main === module) { const a = process.argv.slice(2), l = (x) => x && x.split(","); scan({ widths: a[0] && l(a[0]), looks: l(a[1]), roles: l(a[2]), shots: a[3] }).then((f) => { for (const k of Object.keys(f).sort()) console.log(k + "\n    " + f[k].length + "×: " + [...new Set(f[k])].slice(0, 4).join(" | ")); }); }
