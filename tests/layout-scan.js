// 04.12 (owner: «Вот ошибка. Ищи подобные ошибки в приложении» — «Bugün» cut under «›» on Kassa): a scan of every
// screen at real phone widths, both looks, az and ru: a control whose text does not fit (cut), or two controls that
// overlap. Used by tests/t/99-1204-layout-scan.js; run alone: node tests/layout-scan.js
const { open, seed, uuid, bakuToday, OWNER, AGENT, SPEC, R1, R2 } = require("./lib");
const PROBE = () => {
  const out = [], seen = new Set();
  const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0.05 && r.bottom > 0 && r.top < innerHeight; };
  const name = (e) => (e.getAttribute("data-act") || e.tagName.toLowerCase()) + (e.dataset.id ? "#" + e.dataset.id : "") + "«" + (e.textContent || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 24) + "»";
  const root = document.querySelector("#sheet:not([hidden])") && document.querySelector("#sheet").offsetParent ? document.querySelector("#sheet") : document.body;
  const els = [...root.querySelectorAll("button, a.primary, a.ghost, .chip, input[type=text], input:not([type]), select")].filter(vis).filter((e) => !e.closest("#tabs, #fab, .fabwrap"));
  for (const e of els) {
    if (e.closest("#cal .ev, #tabs, .cstat table, .pay table, .vsw2")) continue;   // blocks scale on purpose; tabs and tables have their own tests
    const cs = getComputedStyle(e);
    // text wider than its box (cut, or spilling over the next control); an ellipsis on purpose is not counted
    if (e.scrollWidth > e.clientWidth + 2 && cs.textOverflow !== "ellipsis" && e.textContent.trim() && !/^(INPUT|SELECT)$/.test(e.tagName)) out.push("CUT " + name(e) + " " + e.scrollWidth + ">" + e.clientWidth);
  }
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const a = els[i], b = els[j]; if (a.contains(b) || b.contains(a)) continue;
    if (a.closest("#cal") || b.closest("#cal")) continue;
    const r = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
    if (w > 4 && h > 4) { const k = name(a) + " × " + name(b); if (!seen.has(k)) { seen.add(k); out.push("OVERLAP " + k + " (" + Math.round(w) + "×" + Math.round(h) + ")"); } }
  }
  return out;
};
// 01.01.2027: «Qeydlər» — only a specialist has it: the folders, a folder, reading, writing, the folder's name
async function notes(w, look, lang, tag, add) {
  const db = seed(), at = new Date().toISOString(), f = uuid();
  db.note_folders.push({ id: f, owner: SPEC, name: "Gözdəymə və nəzər üçün oxunan uzun adlı ayələr", created_at: at, updated_at: at });
  db.notes.push({ id: uuid(), owner: SPEC, folder_id: f, title: "Fələq surəsi — səhər və axşam üç dəfə", body: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ\nDe: Sığınıram sübhün Rəbbinə", created_at: at, updated_at: at });
  const s = await open(SPEC, { db, lang, viewport: { width: w, height: 760 }, init: [(l) => { try { localStorage.setItem("ruqya.look", l); } catch (e) {} }, look] }), p = s.page;
  const probe = async (where) => { await p.waitForTimeout(350); add(tag + " notes " + where, await p.evaluate(PROBE)); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 1) add(tag + " notes " + where, ["WIDER " + o]); };
  const close = async () => { await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(500); };
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="notes"]'); await p.locator('[data-act="nt-open"]').waitFor(); await probe("folders");
    await p.click('[data-act="nt-open"]'); await p.locator('[data-act="nt-view"]').waitFor(); await probe("folder");
    await p.click('[data-act="nt-fold"]'); await probe("folder's name"); await close();
    await p.click('[data-act="nt-view"]'); await probe("reading"); await p.click('[data-act="nt-edit"]'); await probe("writing"); await close();
    if (s.errors.length) add(tag + " notes", ["PAGE ERROR " + s.errors.join(" | ")]);
  } finally { await s.close(); }
}
async function scan(opt) {
  const found = {};
  const add = (where, list) => list.forEach((x) => { (found[x] = found[x] || []).push(where); });
  for (const w of opt.widths || [320, 390, 430]) for (const [look, lang] of opt.looks || [["sand", ""], ["night", "ru"]]) {
    const db = seed(), now = new Date().toISOString();
    db.appts.push({ id: uuid(), reader_id: R1, date: bakuToday(-1), time: "10:00", duration: 90, name: "Ləğv Olan Pasiyent Uzun Adı", phone: "050 111 22 33", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 1, created_by: AGENT, created_at: now, updated_at: now });
    const s = await open(OWNER, { db, lang, viewport: { width: w, height: 760 }, init: [(l) => { try { localStorage.setItem("ruqya.look", l); } catch (e) {} }, look] });
    const p = s.page, tag = w + " " + look + " " + (lang || "az");
    const probe = async (where) => { await p.waitForTimeout(350); add(tag + " " + where, await p.evaluate(PROBE)); };
    try {
      await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1800);
      const tab = async (t) => { await p.click('#tabs [data-tab="' + t + '"]').catch(() => {}); await p.waitForTimeout(400); };
      const yesterday = async () => { await p.click('#top [data-act="shift"][data-n="-1"]').catch(() => {}); };
      await probe("day today"); await yesterday(); await probe("day yesterday");
      await p.click('[data-act="view"][data-id="list"]').catch(() => {}); await probe("day list"); await p.click('[data-act="view"][data-id="grid"]').catch(() => {});
      await tab("cash"); await probe("cash"); await yesterday(); await probe("cash yesterday"); await yesterday(); await probe("cash 2 days ago");
      await tab("stats");
      for (const sec of ["today", "cweek", "week", "cmonth", "month", "prod", "reg"]) { if (await p.locator('#top [data-act="st-sec"][data-id="' + sec + '"]').count()) { await p.click('#top [data-act="st-sec"][data-id="' + sec + '"]'); await probe("stats " + sec); if (sec === "today") { await yesterday(); await probe("stats today −1"); } } }
      await tab("patients");
      for (const sec of ["all", "mine", "cancel", "conf", "lost"]) { if (await p.locator('[data-act="p-sec"][data-id="' + sec + '"]').count()) { await p.click('[data-act="p-sec"][data-id="' + sec + '"]'); await probe("patients " + sec); } }
      await p.click('[data-act="pf-open"]').catch(() => {}); await probe("filter window"); await p.click('#sheet [data-act="close"]').catch(() => {});
      await tab("reg"); await probe("reg");
      await tab("readers");
      for (const sec of ["spec", "breaks", "staff", "view", "notify", "acc"]) { if (await p.locator('[data-act="set-sec"][data-id="' + sec + '"]').count()) { await p.click('[data-act="set-sec"][data-id="' + sec + '"]'); await probe("settings " + sec); } }
      await p.click("#fab").catch(() => {}); await probe("new booking"); await p.click('#sheet [data-act="close"]').catch(() => {});
      if (s.errors.length) add(tag, ["PAGE ERROR " + s.errors.join(" | ")]);
    } finally { await s.close(); }
    await notes(w, look, lang, tag, add);
  }
  return found;
}
module.exports = { scan };
if (require.main === module) scan({}).then((f) => { for (const [k, v] of Object.entries(f)) console.log(k, "\n    at:", v.slice(0, 4).join(" | "), v.length > 4 ? "… (" + v.length + ")" : ""); });
