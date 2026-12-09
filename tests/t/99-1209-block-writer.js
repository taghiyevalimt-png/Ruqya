// 09.12 (owner): «В блоках на главном экране пусть еще показывает какой агент продаж записал пациента, если хватит
// места в блоках. Только эти три вещи пусть показывает по мере того сколько помещается: имя клиента, его статус
// (например təsdiqləndi), и имя агента продаж (например Yazdı: Nərmin)». The phone is no longer in a block; a line
// that does not fit wholly is not shown at all (never cut in half).
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  for (const [w, lang] of [[390, ""], [320, ""], [390, "ru"]]) {
    const db = L.seed(), t = L.bakuToday(), now = new Date().toISOString(); db.appts = [];
    const agent = (db.staff.find((x) => x.id === L.AGENT) || {}).name;
    const mk = (rid, time, dur, name, st, conf) => db.appts.push({ id: L.uuid(), reader_id: rid, date: t, time, duration: dur, name, phone: "050 111 22 33", price: 0, share: 0, status: st, note: "", settled: false, service: "Ruqya", confirmed: conf, place: "ofis", follow: 0, created_by: L.AGENT, created_at: now, updated_at: now });
    mk(L.R1, "10:00", 120, "Aysel Məmmədova", "wait", true); mk(L.R2, "10:00", 30, "Rəşad", "wait", false); mk(L.R1, "13:00", 60, "Günay", "cancel", false);
    const s = await L.open(L.OWNER, { db, lang, clock: t + "T05:30:00Z", viewport: { width: w, height: 800 } });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1800);
      const g = await p.evaluate(() => [...document.querySelectorAll("#cal .ev")].map((e) => { const r = e.getBoundingClientRect();
        const kids = [...e.children].filter((c) => getComputedStyle(c).display !== "none").map((c) => ({ cls: c.className, txt: c.textContent.trim(), cut: c.getBoundingClientRect().bottom > r.bottom + 1 || c.scrollWidth > c.clientWidth + 1 }));
        return { txt: e.textContent, kids }; }));
      const tag = w + (lang || "az") + ": ";
      const big = g.find((x) => /Aysel/.test(x.txt));
      const wl = lang ? "Записал(а): " : "Yazdı: ";
      check(big && big.kids.some((k) => /wby/.test(k.cls) && k.txt === wl + agent), tag + "a tall block shows who wrote it: " + JSON.stringify(big && big.kids));
      check(big.kids.map((k) => k.cls.replace(/\bnwm\b/, "").trim().split(" ")[0]).join(",") === ",stw,wby"   /* nwm: the name measured whole (19:01) */, tag + "only the name, the status and who wrote it, in that order: " + JSON.stringify(big.kids.map((k) => k.cls)));
      check(g.every((x) => !/050 111 22 33/.test(x.txt)), tag + "no phone in any block");
      check(g.every((x) => x.kids.filter((k) => /stw|wby/.test(k.cls)).every((k) => !k.cut)), tag + "a line is shown wholly or not at all: " + JSON.stringify(g.map((x) => x.kids)));
      check(!s.errors.length, tag + "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
