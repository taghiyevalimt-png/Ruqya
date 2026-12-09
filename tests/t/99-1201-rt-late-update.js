// 01.12 (bug hunt, risk A5-10): a late live event about a booking that was just deleted — here or on another phone —
// put the booking back on the screen (until the next full load). Such an UPDATE (an edit made a moment before the delete)
// can reach the phone after the delete. Now an UPDATE for a booking deleted within the last minute is ignored; a
// restore from the journal (INSERT with the same id) still shows it at once.
const { open, check, seed, OWNER } = require("../lib");

async function joined(s) {
  for (let i = 0; i < 100 && !s.ctl.rtJoined; i++) await s.page.waitForTimeout(100);
  check(s.ctl.rtJoined, "the live line was joined");
  await s.page.waitForTimeout(400);
}
const shows = (p, name) => p.evaluate((n) => document.querySelector("#main").textContent.indexOf(n) >= 0, name);

module.exports = async () => {
  // A) deleted on another phone: DELETE event, then a late UPDATE of the same booking
  let s = await open(OWNER, { rt: true });
  try {
    const p = s.page;
    await p.waitForSelector("#cal >> text=Test Pasiyent", { timeout: 15000 });
    await joined(s);
    const a = Object.assign({}, s.db.appts[0]);
    // the fake live line works: an edit on another phone shows at once
    s.db.appts[0].name = "Canlı Ad"; s.ctl.rt("UPDATE", "appts", Object.assign({}, s.db.appts[0]), { id: a.id });
    await p.waitForTimeout(700);
    check(await shows(p, "Canlı Ad"), "a live UPDATE is shown (the fake live line works)");
    a.name = "Canlı Ad";
    s.db.appts.splice(0, 1);
    s.ctl.rt("DELETE", "appts", null, { id: a.id });
    await p.waitForTimeout(700);
    check(!(await shows(p, "Canlı Ad")), "deleted on another phone: gone");
    s.ctl.rt("UPDATE", "appts", Object.assign({}, a, { note: "late" }), { id: a.id });
    await p.waitForTimeout(900);
    check(!(await shows(p, "Canlı Ad")), "a late UPDATE after the DELETE does not bring the booking back");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }

  // B) deleted here (with «Geri al» waiting 5 s), then a late UPDATE; C) then a restore (INSERT) shows it again
  const db = seed(); db.appts[0].created_by = OWNER;
  s = await open(OWNER, { rt: true, db });
  try {
    const p = s.page;
    await p.waitForSelector("#cal >> text=Test Pasiyent", { timeout: 15000 });
    await joined(s);
    const a = Object.assign({}, s.db.appts[0]);
    await p.waitForTimeout(2500);
    await p.click("#cal >> text=Test Pasiyent");
    await p.click('[data-act="del-appt"]'); await p.waitForTimeout(700);
    await p.click('[data-act="del-appt"]');
    await p.waitForTimeout(5800);
    check(s.db.appts.length === 0, "deleted on the server");
    s.ctl.rt("UPDATE", "appts", Object.assign({}, a, { note: "late" }), { id: a.id });
    await p.waitForTimeout(900);
    check(!(await shows(p, "Test Pasiyent")), "deleted here: a late UPDATE does not bring it back");
    s.db.appts.push(a);
    s.ctl.rt("INSERT", "appts", Object.assign({}, a), null);
    await p.waitForTimeout(900);
    check(await shows(p, "Test Pasiyent"), "a restore (INSERT of the same id) is shown");
    // the restored booking takes later changes as usual (the «just deleted» mark does not hide them)
    s.db.appts[0].name = "Bərpa Adı"; s.ctl.rt("UPDATE", "appts", Object.assign({}, s.db.appts[0]), { id: a.id });
    await p.waitForTimeout(900);
    check(await shows(p, "Bərpa Adı"), "an edit of the restored booking is shown");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
