// 18.12 (5): the way a phone gets a new version.
// 1) A stale copy of the page (still naming a library file that is gone — as after 2.45.4 → 2.84.0) recovers by itself:
//    version.txt is newer, the page reloads itself once with ?v= and the fresh copy starts (no tap needed).
// 2) With sessionStorage blocked (storage switched off), a page that stays stale reloads itself only once per version —
//    before, the reload count never grew and the page reloaded itself every second for ever.
// 3) The library did not download (no network at the start, «Proqram yüklənmədi»): when the network comes back the page
//    loads again by itself.
// 4) publish.sh refuses to publish when index.html names a local file that is not in git.
const L = require("../lib");
const { check } = L;
const fs = require("fs"), path = require("path");
module.exports = async () => {
  const ROOT = path.join(__dirname, "..", "..");
  const CUR = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const lib = (CUR.match(/<script src="(vendor\/supabase-[^"]+\.js)"><\/script>/) || [])[1];
  check(lib && fs.existsSync(path.join(ROOT, lib)), "the page's library file exists: " + lib);
  // the old copy: the same page naming a library file that no longer exists (a src attribute is outside the CSP hashes)
  const STALE = CUR.replace('src="' + lib + '"', 'src="vendor/supabase-2.45.4.js"');
  const isBase = (s, u) => u.replace(/[?#].*$/, "") === s.base;

  // ---- 1) stale page + missing library: recovers by itself
  {
    const s = await L.open(null, {});
    try {
      const p = s.page;
      await s.context.route((u) => isBase(s, u.href) && !/[?&](v|check)=/.test(u.href), (r) => r.fulfill({ status: 200, contentType: "text/html", body: STALE }));
      await s.context.route("**/version.txt*", (r) => r.fulfill({ status: 200, contentType: "text/plain", body: "20991231000000\n" }));
      await p.goto(s.base);
      await p.waitForFunction(() => /[?&]v=20991231000000/.test(location.search) && !!window.supabase, null, { timeout: 15000 });
      await p.locator("#l-mail").waitFor({ timeout: 10000 });
      check(true, "stale page recovered");
    } finally { await s.close(); }
  }

  // ---- 2) sessionStorage blocked: a page that stays stale reloads at most once
  {
    const s = await L.open(null, {});
    try {
      const p = s.page;
      await s.context.addInitScript(() => { try { Object.defineProperty(window, "sessionStorage", { configurable: true, get: function () { throw new DOMException("denied", "SecurityError"); } }); } catch (e) {} });
      await s.context.route("**/version.txt*", (r) => r.fulfill({ status: 200, contentType: "text/plain", body: "20991231000000\n" }));
      let navs = 0;
      p.on("framenavigated", (f) => { if (f === p.mainFrame()) navs++; });
      await p.goto(s.base);
      await p.waitForTimeout(6000);
      check(navs <= 2, "storage blocked: the page reloaded itself " + navs + " times in 6 s (expected at most 2: start + one try)");
      check(await p.locator("#l-mail").count() === 1, "storage blocked: the sign-in screen stands");
    } finally { await s.close(); }
  }

  // ---- 3) the library did not download; the network comes back
  {
    const s = await L.open(null, {});
    try {
      const p = s.page;
      let fail = true;
      await s.context.route("**/vendor/supabase-*.js", (r) => fail ? r.abort() : r.continue());
      await p.goto(s.base);
      await p.locator('#main [data-act="reload"]').waitFor({ timeout: 10000 });
      fail = false;
      await s.context.setOffline(true);
      await p.waitForTimeout(300);
      await s.context.setOffline(false);
      await p.waitForFunction(() => !!window.supabase, null, { timeout: 10000 }).catch(() => {});
      check(await p.evaluate(() => !!window.supabase), "network back: the page loaded again with the library");
      await p.locator("#l-mail").waitFor({ timeout: 10000 });
    } finally { await s.close(); }
  }

  // ---- 4) publish.sh: no publish with a missing local file
  const pub = fs.readFileSync(path.join(ROOT, "publish.sh"), "utf8");
  check(/git ls-files --error-unmatch "\$f"/.test(pub) && /index\.html loads \$f/.test(pub), "publish.sh checks the page's local files are in git");
  const re = /(src|href|srcset)="([A-Za-z0-9_.\/-]+\.(js|css|png|webp|svg|woff2|webmanifest))"/g;
  let m, miss = [];
  while ((m = re.exec(CUR))) if (!fs.existsSync(path.join(ROOT, m[2]))) miss.push(m[2]);
  check(!miss.length, "every local file the page names exists: " + miss.join(", "));
};
