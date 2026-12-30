// 30.12 (v9): «Fasilələri kim dəyişə bilər»: three chosen people with longer names stood on one line: the specialist's name was squeezed to one
// letter a row (or covered) and the names ran out of the window (390 px and narrower). And closed break chips looked the same as those that open.
const { open, check, OWNER, AGENT, R1, R2, seed, uuid, bakuToday } = require("../lib");
module.exports = async () => {
  const now = new Date().toISOString(), bad = [];
  const mk = () => { const db = seed(), ids = ["Tahirə Əliyeva", "Nigar Həsənova", "Vüsalə Cəfərova"].map((name) => { const id = uuid(); db.staff.push({ id, name, role: "agent", want: null, created_at: now, hide_stats: false }); return id; });
    db.readers[1].name = "Dr. Günel"; [R1, R2].forEach((r) => db.breaks.push({ id: uuid(), title: "Namaz", start_time: "13:00", end_time: "13:30", reader_id: r, days: null, date_from: bakuToday(), date_to: null, skip: null, mday: null, created_at: now }));
    db.app_settings = [{ id: "brk_grants", value: { r: { [R2]: ids } }, updated_at: now }]; return db; };
  const breaks = async (p) => { await p.locator("#tabs:not([hidden])").waitFor(); await p.waitForTimeout(1200); await p.click('#tabs [data-tab="readers"]'); await p.waitForTimeout(400); await p.click('#top [data-act="set-sec"][data-id="breaks"]'); await p.waitForTimeout(300); };
  for (const w of [320, 390]) { const s = await open(OWNER, { db: mk(), viewport: { width: w, height: 760 } }), p = s.page;
    try { await breaks(p); await p.click('#main [data-act="brkgr"]'); await p.waitForTimeout(500);
      const r = await p.evaluate((id) => { const sh = document.querySelector("#sheet"), b = sh.querySelector('[data-act="brkgr-ed"][data-id="' + id + '"]'), a = b.children[0], g = document.createRange(); g.selectNodeContents(a); const q = g.getBoundingClientRect(), z = b.children[1].getBoundingClientRect();
        return { wide: sh.scrollWidth - sh.clientWidth, over: q.right - z.left, h: q.height, right: z.right, t: b.children[1].textContent }; }, R2);
      if (!/Tahirə Əliyeva/.test(r.t) || !/Vüsalə/.test(r.t)) bad.push("names: " + r.t); if (r.wide > 1 || r.right > w) bad.push(w + ": wider than the window " + JSON.stringify(r)); if (r.over > 0 || r.h > 50) bad.push(w + ": the specialist's name is squeezed " + JSON.stringify(r));
    } finally { await s.close(); } }
  const s = await open(AGENT, { db: mk() }), p = s.page;
  try { await breaks(p); const st = await p.evaluate(() => [...document.querySelectorAll("#main .bchip")].map((c) => [c.disabled, getComputedStyle(c).borderTopStyle, getComputedStyle(c).backgroundColor].join()));
    check(st.length === 2 && st.some((x) => /^true/.test(x)) && st.some((x) => /^false/.test(x)), "one closed, one open: " + st); if (st[0].replace(/^\w+/, "") === st[1].replace(/^\w+/, "")) bad.push("a closed chip looks as an open one: " + st);
  } finally { await s.close(); }
  check(!bad.length, bad.join("\n"));
};
