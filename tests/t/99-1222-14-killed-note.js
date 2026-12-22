// 22.12: only the note of a booking is changed on a slow line and the app is closed before the answer: the row on the server has
// the same patient, day and time, but not the note — the draft must be offered at the next start, not dropped as «already saved».
const L = require("../lib"), { check } = L; const SB = "https://ldkhdeehrrajvgrtieal.supabase.co";
module.exports = async () => {
  const db = L.seed(), d = L.bakuToday(7), id = L.uuid();
  db.appts.push({ id, reader_id: L.R1, date: d, time: "14:00", duration: 90, name: "Leyla", phone: "050 999 01 02", price: 0, share: 0, status: "wait", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: L.AGENT, created_at: "2026-12-10T08:00:00Z", updated_at: "2026-12-10T08:00:00Z" });
  const s = await L.open(L.AGENT, { db });
  try {
    const p = s.page; p.setDefaultTimeout(8000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    let hang = true; await s.context.route(SB + "/rest/v1/appts*", async (r) => { if (r.request().method() === "PATCH" && hang) return; return r.fallback(); });
    await L.goDay(p, d); await p.waitForTimeout(400); await p.click('#cal .ev[data-id="' + id + '"]'); await p.locator("#sheet .detail").waitFor();
    await p.click('#sheet [data-act="edit-appt"]'); await p.locator("#f-note").waitFor(); await p.fill("#f-note", "Dərmanı gətirsin"); await p.click('#sheet [data-act="save-appt"]'); await p.waitForTimeout(900);
    const now = await p.evaluate(() => document.querySelectorAll(".draftbox").length); check(now === 0, "no notice while the save is on its way: " + now);
    const cdp = await s.context.newCDPSession(p); cdp.send("Page.crash").catch(() => {}); await new Promise((r) => setTimeout(r, 800)); hang = false;
    const q = await s.context.newPage(); await q.addInitScript(() => sessionStorage.setItem("seeded", "1")); await q.goto(s.base); await q.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await q.waitForTimeout(2500);
    check((await q.evaluate(() => document.querySelectorAll(".draftbox").length)) === 1, "the unsaved note is offered at the next start");
    await q.click('[data-act="draft-open"]'); await q.locator("#f-note").waitFor();
    check((await q.inputValue("#f-note")) === "Dərmanı gətirsin", "with what was typed");
    await q.click('#sheet [data-act="save-appt"]'); await q.waitForTimeout(1500);
    check(db.appts.find((x) => x.id === id).note === "Dərmanı gətirsin" && db.appts.filter((x) => x.name === "Leyla").length === 1, "saved into the same booking");
    check(!(await q.evaluate(() => localStorage.getItem("ruqya.draft.v1"))), "nothing left behind");
  } finally { await s.close(); }
};
