// 22.12 («Qara siyahı»): what the tests 99-1222g-* share
const L = require("./lib");
const P1 = "050 111 22 33", P2 = "055 765 43 21";
const iso = (d = 0) => new Date(Date.now() - d * 864e5).toISOString();
const ap = (o) => Object.assign({ id: L.uuid(), reader_id: L.R2, date: L.bakuToday(3), time: "12:00", duration: 60, name: "Pis Pasiyent", phone: P1, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: iso(1), updated_at: iso(1) }, o);
const bl = (o) => { const b = Object.assign({ id: L.uuid(), phone: P1, name: "Pis Pasiyent", note: "", blocked_by: L.OWNER, created_at: iso() }, o); b.k = b.phone.replace(/\D/g, "").slice(-9); return b; };
async function start(who, db, opt) { const s = await L.open(who, Object.assign({ db }, opt || {})); s.page.setDefaultTimeout(8000); await s.page.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await s.page.waitForTimeout(1300); return s; }
const txt = (p, q) => p.evaluate((x) => { const e = document.querySelector(x); return e ? e.innerText.replace(/\s+/g, " ").trim() : null; }, q);
const shown = (p, q) => p.evaluate((x) => { const e = document.querySelector(x); return !!e && e.offsetParent !== null; }, q);
async function sec(p, id) { await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(250); await p.click('[data-act="p-sec"][data-id="' + id + '"]'); await p.waitForTimeout(400); }
async function card(p, name) { await sec(p, "all"); await p.click('#plist [data-act="patient"]:has-text("' + name + '")'); await p.locator("#sheet h2").waitFor(); await p.waitForTimeout(400); }
async function form(p) { await p.click('#tabs [data-tab="day"]'); await p.waitForTimeout(250); await p.click("#fab"); await p.locator("#f-phone").waitFor(); await p.waitForTimeout(700); }
async function shut(p) { await p.evaluate(() => { const b = document.querySelector('#sheet [data-act="close"]'); if (b) b.click(); }); await p.waitForTimeout(500); }
const writes = (s, t) => s.ctl.log.filter((x) => /^(POST|PATCH|DELETE)/.test(x) && x.includes("/rest/v1/" + t)).length;
module.exports = { L, P1, P2, iso, ap, bl, start, txt, shown, sec, card, form, shut, writes };
