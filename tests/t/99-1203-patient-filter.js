// 03.12 (owner): «Pasiyentlər» — a filter button in every block: specialists, sales agents, level (✅ birinci xatırlatma,
// ✅✅ ikinci xatırlatma, ✅✅✅ satış edildi). A «Satış edildi» booking no longer vanishes from «Ləğv olunanlar»:
// it stays there, in gold. Older patients (outside the loaded weeks) are filtered through ruqya_patient_links.
const { open, check, seed, uuid, bakuToday, OWNER, AGENT, R1, R2 } = require("../lib");
const AG2 = "33333333-3333-4333-8333-333333333333";
const now = new Date().toISOString();
const ap = (o) => Object.assign({ id: uuid(), reader_id: R1, date: bakuToday(-3), time: "10:00", duration: 90, name: "", phone: "", price: 0, share: 0, status: "cancel", note: "", settled: false, service: "Ruqya", confirmed: false, place: "ofis", follow: 0, created_by: AGENT, created_at: now, updated_at: now }, o);
module.exports = async () => {
  const db = seed();
  db.staff.push({ id: AG2, name: "Leyla", role: "agent", want: null, created_at: now, hide_stats: false });
  db.appts.push(
    ap({ name: "Bir Xatır", phone: "050 100 00 01", follow: 1, reader_id: R1, created_by: AGENT }),
    ap({ name: "İki Xatır", phone: "050 100 00 02", follow: 2, reader_id: R2, created_by: AG2, time: "11:00" }),
    ap({ name: "Satılan Pasiyent", phone: "050 100 00 03", follow: 3, reader_id: R1, created_by: AG2, time: "12:00" }),
    ap({ name: "Sıfır Ləğv", phone: "050 100 00 04", follow: 0, reader_id: R2, created_by: AGENT, time: "13:00" }),
    // came once 120 days ago (outside the loaded weeks), nothing since: «Qayıtmayanlar»
    ap({ name: "Köhnə Pasiyent", phone: "050 100 00 05", status: "wait", reader_id: R2, created_by: AG2, date: bakuToday(-120) }),
  );
  const s = await open(OWNER, { db });
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(400);
    const sec = async (id) => { await p.click('[data-act="p-sec"][data-id="' + id + '"]'); await p.waitForTimeout(350); };
    const list = async () => p.textContent("#plist");
    const tog = async (g, id) => { await p.click('#sheet [data-act="pf-tog"][data-g="' + g + '"][data-id="' + id + '"]'); await p.waitForTimeout(250); };
    const clear = async () => { if (await p.locator('#main [data-act="pf-clear"]').count()) { await p.click('#main [data-act="pf-clear"]'); await p.waitForTimeout(300); } };
    const filt = async (g, id) => { await clear(); await p.click('[data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips"); await p.waitForTimeout(600); await tog(g, id); await p.click('#sheet .btns [data-act="close"]'); await p.waitForTimeout(400); };

    // the button is in every block
    for (const id of ["all", "mine", "cancel", "conf", "lost"]) {
      if (!(await p.locator('[data-act="p-sec"][data-id="' + id + '"]').count())) continue;
      await sec(id); check(await p.locator('#main [data-act="pf-open"]').count() === 1, "filter button in block " + id);
    }
    // 19.12 (owner 18:26): «Satış edildi» is no longer a cancellation — it is not in «Ləğv olunanlar» (03.12 kept it in gold)
    await sec("cancel");
    let t = await list();
    check(!/Satılan Pasiyent/.test(t) && /Bir Xatır/.test(t) && /İki Xatır/.test(t) && /Sıfır Ləğv/.test(t), "three in Ləğv olunanlar, not the sold one: " + t);
    check(await p.locator("#plist .card.sold").count() === 0, "no gold card");
    // the filter window has the three groups
    await p.click('[data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips"); await p.waitForTimeout(600);
    const sh = await p.textContent("#sheet");
    check(/Mütəxəssislər/.test(sh) && /Satış agentləri/.test(sh) && /Səviyyə/.test(sh) && /Birinci xatırlatma/.test(sh) && /İkinci xatırlatma/.test(sh) && /Satış edildi/.test(sh), "three groups: " + sh);
    check(/Nurlana/.test(sh) && /Leyla/.test(sh) && /İlkin/.test(sh), "agents and specialists listed: " + sh);
    const ag = await p.$$eval('#sheet [data-act="pf-tog"][data-g="a"]', (x) => x.map((e) => e.textContent.trim()));
    check(ag.join(",") === "Leyla,Nurlana", "only sales agents (no admins) in «Satış agentləri»: " + ag.join(","));
    await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(300);
    // level ✅✅✅
    await filt("l", "3"); t = await list();
    check(!/Satılan Pasiyent|Bir Xatır|İki Xatır|Sıfır Ləğv/.test(t) && /Filtrə uyğun heç nə yoxdur/.test(t), "level 3: nothing (the sold one left the list): " + t);
    check(/✅✅✅/.test(await p.textContent(".pfbar")), "the bar says what is chosen");
    // level ✅ and ✅✅ together
    await filt("l", "1"); await p.click('[data-act="pf-open"]'); await p.waitForSelector("#sheet .pfchips"); await p.waitForTimeout(600); await tog("l", "2"); await p.click('#sheet .btns [data-act="close"]'); await p.waitForTimeout(400);
    t = await list(); check(/Bir Xatır/.test(t) && /İki Xatır/.test(t) && !/Satılan|Sıfır/.test(t), "levels 1+2: " + t);
    // specialist İlkin
    await filt("r", R2); t = await list();
    check(/İki Xatır/.test(t) && /Sıfır Ləğv/.test(t) && !/Bir Xatır|Satılan/.test(t), "specialist İlkin: " + t);
    // agent Leyla
    await filt("a", AG2); t = await list();
    check(/İki Xatır/.test(t) && !/Satılan Pasiyent|Bir Xatır|Sıfır/.test(t), "agent Leyla: " + t);
    // «Qayıtmayanlar»: the old visit is known only through ruqya_patient_links
    await sec("lost"); await p.waitForTimeout(800); t = await list();
    check(/Köhnə Pasiyent/.test(t), "lost + Leyla: the old patient (by the two-year links): " + t);
    check(s.ctl.links >= 1, "ruqya_patient_links was asked");
    await filt("a", AGENT); t = await list();
    check(!/Köhnə Pasiyent/.test(t) && /Filtrə uyğun heç nə yoxdur/.test(t), "lost + Nurlana: nobody: " + t);
    // «Pasiyentlər» with specialist Əli
    await sec("all"); await filt("r", R1); t = await list();
    check(/Bir Xatır/.test(t) && /Satılan Pasiyent/.test(t) && !/İki Xatır|Sıfır Ləğv|Köhnə Pasiyent/.test(t), "patients of Əli: " + t);
    // kept on the phone after a reload
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1200);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(500);
    check(/Əli/.test(await p.textContent(".pfbar")) && !/Köhnə Pasiyent/.test(await list()), "the filter is kept: " + (await p.textContent(".pfbar")));
    await clear(); t = await list();
    check(/Köhnə Pasiyent/.test(t) && /İki Xatır/.test(t), "cleared: everybody again");
    check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
  } finally { await s.close(); }
};
