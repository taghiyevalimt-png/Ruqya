// 08.12 (owner, queue item 1): bigger tap zones, the look unchanged. Before: 53% of the tappable things were smaller than
// 44 px (audit VP-1); icons 22–26 px tall, chips 38 px, the specialists' bar 34 px. Now a finger anywhere within ±22 px
// of a control's centre hits that control (measured with elementFromPoint), on the day, list, card, statistics,
// patients, settings and the booking form, sand and night. Exceptions: neighbours that touch (the view switch, ‹ ›:
// at least 40 px each), and the 🟢 / 📋 pair that shares the 54 px corner under the hours (each its half, ~40 px tall: the calendar foot is 40 px).
const { open, check, OWNER, AGENT, seed } = require("../lib");
function zones() {
  const sel = 'button,a[href],[data-act],input:not([type=hidden]),select,textarea,[role=button]';
  const tops = [...document.querySelectorAll("#top,.top")].map((e) => e.getBoundingClientRect().bottom).filter((b) => b > 0 && b < innerHeight / 2);
  const lows = [...document.querySelectorAll("#tabs,#spbar,.cal-foot,.sheet .btns,.sheet .foot,#fab")].filter((e) => e.offsetParent || getComputedStyle(e).position === "fixed").map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.top > innerHeight / 2);
  const top = Math.max(0, ...tops), low = Math.min(innerHeight, ...lows.map((r) => r.top));
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest("[hidden],#splash") || el.disabled || (el.parentElement && el.parentElement.closest(sel))) continue;
    if (el.matches("input[type=radio],input[type=checkbox]")) continue;   // inside a big label
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const fixedEl = !!el.closest("#tabs,#spbar,.cal-foot,#top,.top,.sheet .btns,.sheet .foot,#fab");
    if (!fixedEl && (cy - 24 < top || cy + 24 > low)) continue;   // too near the edge of what is shown: not measurable
    if (cx < 0 || cx > innerWidth) continue;
    const hit = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && (e === el || el.contains(e)); };
    if (!hit(cx, cy)) continue;
    let l = 0, rr = 0, u = 0, d = 0; while (l < 22 && hit(cx - l - 1, cy)) l++; while (rr < 22 && hit(cx + rr + 1, cy)) rr++; while (u < 22 && hit(cx, cy - u - 1)) u++; while (d < 22 && hit(cx, cy + d + 1)) d++;
    const w = l + rr + 1, h = u + d + 1, corner = !!el.closest(".cal-foot") && el.classList.contains("freec"), pair = !!el.closest(".vsw2,.daynav");
    const ok = corner ? w >= 24 && h >= 38 : pair ? w >= 40 && h >= 44 : w >= 44 && h >= 44;
    if (!ok) out.push((el.dataset.act || el.tagName) + "«" + (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 14) + "» " + w + "×" + h);
  }
  return out;
}
module.exports = async () => {
  for (const [who, look] of [[AGENT, "sand"], [OWNER, "night"]]) {
    const s = await open(who, { db: seed(), viewport: { width: 390, height: 844 }, init: [(l) => { try { localStorage.setItem("ruqya.look", l); } catch (e) {} }, look] });
    try {
      const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
      const tag = (who === OWNER ? "owner " : "agent ") + look + " ";
      const go = async (name) => { const z = await p.evaluate(zones); check(!z.length, tag + name + ": every control has a ≥ 44 px zone: " + z.slice(0, 10).join(" | ")); };
      await go("day");
      await p.click('[data-act="view"][data-id="list"]'); await p.waitForTimeout(700); await go("list");
      await p.click('#main [data-act="view-appt"]'); await p.waitForTimeout(700); await go("card");
      await p.click('#sheet [data-act="close"]'); await p.waitForTimeout(400);
      await p.click('[data-act="view"][data-id="grid"]'); await p.waitForTimeout(400);
      for (const t of ["stats", "patients", "readers"]) { await p.click('#tabs [data-tab="' + t + '"]'); await p.waitForTimeout(900); await go(t); }
      await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(400); await p.click("#fab"); await p.waitForTimeout(800); await go("form");
      check(!s.errors.length, "no page errors: " + s.errors.join(" | "));
    } finally { await s.close(); }
  }
};
