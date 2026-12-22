// 22.12 (live error journal 21.12, 08:41 UTC, one phone): six tables at once answered «42501 permission denied». The sign-in
// had run out and could not be renewed at that moment, and supabase-js then sends the request with the public key — as
// nobody. PostgREST answers such a request 401 + 42501 (a signed-in person without the right gets 403 + 42501). The app
// took it for «Bu bölməyə icazə yoxdur. Adminə deyin.» and did not renew the sign-in. Now it is «the sign-in ran out»:
// renewed and loaded again at once, no false message, nothing in the admin's journal.
const { open, check, AGENT } = require("../lib");
module.exports = async () => {
  const s = await open(AGENT);
  try {
    const p = s.page; await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
    let anon = true, renewed = 0, hits = 0, status = 401;
    const errs = [];
    await p.route(/\/auth\/v1\/token\?grant_type=refresh_token/, (r) => { renewed++; anon = false; return r.fallback(); });
    await p.route(/\/rest\/v1\//, (r) => {
      const rq = r.request(), t = new URL(rq.url()).pathname.split("/").pop();
      if (/app_errors|ruqya_log_error/.test(rq.url())) errs.push(rq.postData());
      if (!anon || rq.method() !== "GET") return r.fallback();
      hits++;
      return r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ code: "42501", details: null, hint: null, message: "permission denied for table " + t }) });
    });
    await p.addInitScript(() => { window.__msgs = 0; document.addEventListener("DOMContentLoaded", () => new MutationObserver(() => { if (/icazə yoxdur/.test(document.body.innerText)) window.__msgs++; }).observe(document.body, { childList: true, subtree: true, characterData: true })); });
    // (1) a start whose whole load goes out as nobody
    await p.reload(); await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await p.waitForTimeout(3500);
    const a = await p.evaluate(() => ({ msgs: window.__msgs, tabs: !document.getElementById("tabs").hidden, err: localStorage.getItem("ruqya.errlog") || "" }));
    check(hits > 0, "the load met the refusal");
    check(renewed === 1, "the sign-in is renewed once: " + renewed);
    check(!a.msgs, "no false «no permission»: " + JSON.stringify(a));
    check(!errs.length && !/42501/.test(a.err), "nothing in the journal: " + errs.join() + a.err);
    check(a.tabs, "still signed in");
    // (2) a signed-in person who really has no right (403 + 42501) is still told so
    anon = true; status = 403; const r0 = renewed;
    await p.reload(); await p.waitForTimeout(3500);
    check((await p.evaluate(() => window.__msgs)) > 0, "403 stays «no permission»");
    check(renewed === r0, "and the sign-in is not renewed for it");
    check(!s.errors.length, "no page errors: " + s.errors.join("; "));
  } finally { await s.close(); }
};
