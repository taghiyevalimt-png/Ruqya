// 18.12 (round 6, c2): regression review of round 5 (c152668).
// 1) contacts («Hamısını kontaktlara əlavə et» / one patient's «Kontakta əlavə et»): round 5 took the first number of a
//    field «050 … / 055 …» but not of «050 123 45 67 055 765 43 21» (two numbers, one space) — the contact got 20 digits
//    (cannot be dialled), while «Zəng» / WhatsApp of the same patient already used the first number (onePhone); the same
//    number of another patient then came as a second contact. Now onePhone, and one contact per number.
// 2) publish.sh: a file the page loads with a query («apple-touch-icon.png?v=2», «favicon.png?v=2») was not checked.
const L = require("../lib");
const { check } = L;
const fs = require("fs"), path = require("path"), cp = require("child_process");
module.exports = async () => {
  // 2) publish.sh: the list of local files it checks
  const root = path.join(__dirname, "..", ".."), sh = fs.readFileSync(path.join(root, "publish.sh"), "utf8");
  const line = sh.split("\n").find((l) => /^for f in \$\(grep -oE/.test(l));
  check(line, "2) publish.sh has the local-file check");
  const cmd = line.replace(/^for f in \$\(/, "").replace(/\); do\s*$/, "");
  const files = cp.execSync(cmd, { cwd: root, encoding: "utf8", shell: "/bin/bash" }).split(/\s+/).filter(Boolean);
  check(files.includes("apple-touch-icon.png") && files.includes("favicon.png") && files.includes("vendor/supabase-2.84.0.js") && !files.some((f) => /[?#:]/.test(f)),
    "2) publish.sh checks the files loaded with ?v= too, without the query: " + JSON.stringify(files));
  // 1) contacts
  const db = L.seed();
  const mk = (o) => { const r = Object.assign({ id: L.uuid(), reader_id: L.R1, date: L.bakuToday(-3), time: "10:00", duration: 60, price: 0, share: 0, status: "wait", note: "", settled: false, confirmed: false, place: "ofis", follow: 0, service: "Ruqya", created_by: L.AGENT, created_at: "2026-12-10T08:00:00Z", updated_at: "2026-12-10T08:00:00Z" }, o); db.appts.push(r); return r; };
  mk({ name: "Bir Bosluq", phone: "050 123 45 67 055 765 43 21", date: L.bakuToday(-4) });
  mk({ name: "Eyni Nomre", phone: "050 123 45 67", date: L.bakuToday(-9) });
  const s = await L.open(L.OWNER, { db, clock: "2026-12-18T09:00:00Z",
    init: [() => { window.__c = []; window.RuqyaApp = { setWidgetData: () => {}, setLook: () => {}, version: () => 6, importContacts: (j) => { window.__c.push(j); return true; } }; }] });
  try {
    const p = s.page; p.setDefaultTimeout(6000); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(1500);
    await p.click('#tabs [data-tab="patients"]'); await p.waitForTimeout(1500);
    await p.click('[data-act="contacts-all"]'); await p.waitForTimeout(900); await p.click('[data-act="contacts-all"]'); await p.waitForTimeout(500);
    const rows = JSON.parse((await p.evaluate(() => window.__c[window.__c.length - 1])) || "[]");
    const one = rows.filter((r) => r[0] === "Bir Bosluq" || r[0] === "Eyni Nomre");
    check(one.length === 1 && one[0][1] === "050 123 45 67", "1) two numbers with one space → the first number, one contact per number: " + JSON.stringify(one));
    check(rows.every((r) => r[1].replace(/\D/g, "").length <= 15), "1) no contact number longer than a phone number: " + JSON.stringify(rows));
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
