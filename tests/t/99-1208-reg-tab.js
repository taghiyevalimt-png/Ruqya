// 08.12 (owner, queue item 12): «Qeydiyyat» only for Ulviyye and the admins. The admins' choice of who is in the
// Qeydiyyat statistic (app_settings «reg_hide», the staff card's «Qeydiyyat statistikasında göstərmə») now also
// decides the tab: an admin always has it; an agent or specialist left out of the statistic has no Qeydiyyat button
// (4 buttons, the + still in the middle) and no way into it; the agent who is in
// the statistic (Ulviyye) keeps it. A new person without a role is left out by default in his card.
const { open, check, OWNER, AGENT, SPEC, seed } = require("../lib");
const ULV = "8453d6c8-7e4b-40f3-9b08-7404662821f9", NEW = "a1b2c3d4-0000-4000-8000-0000000000e1";
const db0 = () => { const db = seed(), now = new Date().toISOString();
  db.staff.push({ id: ULV, name: "Ulviyye", role: "agent", want: null, created_at: now, hide_stats: false }, { id: NEW, name: "Yeni İşçi", role: null, want: "agent", created_at: now, hide_stats: false });
  db.app_settings = [{ id: "reg_hide", value: { ids: [AGENT, SPEC] }, updated_at: now }];
  return db; };
const tabs = (p) => p.evaluate(() => { const bs = [...document.querySelectorAll("#tabs button")].filter((b) => !b.hidden), f = document.getElementById("fab").getBoundingClientRect();
  return { t: bs.map((b) => b.dataset.tab).join(), mid: (() => { const i = Math.floor(bs.length / 2), l = bs[i - 1].getBoundingClientRect(), r = bs[i].getBoundingClientRect(); return f.left >= l.right - 1 && f.right <= r.left + 1; })(), fab: !document.getElementById("fab").hidden }; });
module.exports = async () => {
  for (const [who, want] of [[OWNER, true], [ULV, true], [AGENT, false], [SPEC, false]]) {
    const s = await open(who, { db: db0() });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
      const r = await tabs(p);
      check(r.t.split(",").includes("reg") === want, who + ": Qeydiyyat " + (want ? "shown" : "hidden") + ": " + r.t);
      if (r.fab) check(r.mid, who + ": the + is in the middle gap: " + JSON.stringify(r));
      if (!want) { await p.evaluate(() => { location.hash = "#reg"; }); await p.waitForTimeout(600); check(!(await p.$("#main [data-act=\"reg-add\"]")), who + ": no way into Qeydiyyat"); }
      if (want && who !== OWNER) { await p.click('#tabs [data-tab="reg"]'); await p.waitForTimeout(500); check(await p.getAttribute('#tabs [data-tab="reg"]', "aria-current") === "page", "Ulviyye opens Qeydiyyat"); }
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
  // the admin: hiding Ulviyye in her card takes the tab away from her; a new person's card has the box ticked
  const s = await open(OWNER, { db: db0() });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
    await p.click('#tabs [data-tab="readers"]'); await p.click('#top [data-act="set-sec"][data-id="staff"]'); await p.waitForTimeout(400);
    await p.click('#main [data-act="edit-staff"][data-id="' + NEW + '"]'); await p.locator("#s-reghide").waitFor();
    check(await p.isChecked("#s-reghide"), "a person without a role: «Qeydiyyat statistikasında göstərmə» ticked by default");
    check(/«Qeydiyyat» bölməsi ona açılmayacaq/.test(await p.textContent("#sheet")), "the card says it also closes the tab");
    await p.click('[data-act="close"]'); await p.waitForTimeout(300);
    await p.click('#main [data-act="edit-staff"][data-id="' + ULV + '"]'); await p.locator("#s-reghide").waitFor();
    check(!(await p.isChecked("#s-reghide")), "Ulviyye is in the statistic");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
