// 17.12 (3), S-01: GitHub Pages cannot send X-Frame-Options / CSP frame-ancestors, so the page itself refuses to work
// inside another site's frame: no working screen (no tabs, no database requests) and nothing visible but a link to
// open the app on its own — with scripts allowed, with a sandbox that forbids taking the whole window, and with a
// sandbox that switches scripts off. Normal loading (the top window: browser, Android WebView, iPhone home screen)
// still works.
const L = require("../lib");
const { check } = L;
module.exports = async () => {
  const s = await L.open(L.OWNER, { db: L.seed() });
  let evil = null;
  try {
    const p = s.page;
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 });
    check(await p.evaluate(() => getComputedStyle(document.documentElement).display !== "none" && !document.getElementById("nofr")),
      "normal load: the page is visible");
    check(await p.locator("#tabs").isVisible(), "normal load: the working screen is shown");
    check(!s.errors.length, "normal load: no page errors: " + s.errors.join(" | "));

    // another site (another origin: another port of this machine — a public host may not frame a local one at all)
    const frames = { plain: "", sandboxed: ' sandbox="allow-scripts allow-forms allow-same-origin allow-popups"', noscript: ' sandbox="allow-forms"' };
    const html = "<!DOCTYPE html><title>evil</title>" + Object.keys(frames).map((k) =>
      '<iframe name="' + k + '" src="' + s.base + '"' + frames[k] + ' style="display:block;width:380px;height:260px"></iframe>').join("");
    evil = require("http").createServer((req, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end(html); });
    await new Promise((r) => evil.listen(0, "127.0.0.1", r));
    const EVIL = "http://127.0.0.1:" + evil.address().port + "/";
    const q = await s.context.newPage();
    const errs = []; q.on("pageerror", (e) => { if (!/sessionStorage.*sandboxed/.test(String(e))) errs.push(String(e)); });   // that one is the test's own sign-in script
    s.ctl.log.length = 0;
    await q.goto(EVIL);
    await q.waitForTimeout(5000);
    if (q.url().indexOf(s.base) === 0) {
      check(true, "the app took the whole window");   // frame-busting worked: the evil page is gone
    } else {
      check(q.url() === EVIL, "the other site stays: " + q.url());
      for (const k of ["plain", "sandboxed"]) {
        const f = q.frame({ name: k });
        check(f, k + ": the frame exists");
        const st = await f.evaluate(() => ({
          tabs: !!document.getElementById("tabs"), main: !!document.getElementById("main"),
          ruqya: !!window.__ruqya, sb: !!window.supabase,
          link: (document.querySelector('a[target="_blank"]') || {}).href || "",
          text: (document.body && document.body.innerText || "").slice(0, 200) }));
        check(!st.tabs && !st.main && !st.ruqya && !st.sb, k + ": the app did not start inside the frame: " + JSON.stringify(st));
        check(st.link.indexOf(s.base) === 0, k + ": a link opens the app on its own: " + JSON.stringify(st));
      }
      // the frame without scripts: nothing of the page is drawn (the hidden page has no size)
      const box = await q.evaluate(() => { const f = document.querySelector('iframe[name="noscript"]'); try { const d = f.contentDocument; return d ? "same-origin?" : "opaque"; } catch (e) { return "opaque"; } });
      check(box === "opaque", "the script-less frame is another origin: " + box);
      const bb = await q.locator('iframe[name="noscript"]').boundingBox();   // inside the frame's border
      const shot = await q.screenshot({ clip: { x: bb.x + 6, y: bb.y + 6, width: bb.width - 12, height: bb.height - 12 } });
      const blank = await q.evaluate(async (b64) => {
        const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
        const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data; const set = new Set();
        for (let i = 0; i < d.length; i += 16) set.add(d[i] + "," + d[i + 1] + "," + d[i + 2]);
        return set.size;
      }, shot.toString("base64"));
      check(blank === 1, "the script-less frame shows nothing (one plain colour), colours: " + blank);
    }
    const sb = s.ctl.log.filter((l) => /\/rest\/v1\/|\/auth\/v1\//.test(l));
    check(!sb.length, "no database requests from the framed copies: " + sb.slice(0, 5).join(" | "));
    check(!errs.length, "no page errors in the frames: " + errs.join(" | "));
  } finally { if (evil) evil.close(); await s.close(); }
};
