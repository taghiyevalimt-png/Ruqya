// 01.01.2027 «Qeydlər» — typing: an emoji never stays in the field, the cursor does not jump, «undo» and the selected text are not lost,
// a word being composed is not broken, a long paste is not cut silently, a dropped file does not open over the note, HTML is only text.
const { open, check, seed, SPEC } = require("../lib");
const fs = require("fs"), os = require("os"), path = require("path");
module.exports = async () => {
  const db = seed(), s = await open(SPEC, { db, lang: "az", viewport: { width: 900, height: 800 } }), p = s.page, png = path.join(os.tmpdir(), "n4-" + process.pid + ".png");
  const V = (id) => p.evaluate((id) => { const e = document.getElementById(id); return e ? e.value + "|" + e.selectionStart : null; }, id), w = (n) => p.waitForTimeout(n);
  const err = () => p.evaluate(() => { const e = document.getElementById("nt-err"); return e && !e.hidden ? e.textContent : ""; });
  const reset = (t, a, b) => p.evaluate(([t, a, b]) => { const e = document.getElementById("nt-body"); e.focus(); e.select(); if (t) document.execCommand("insertText", false, t); else document.execCommand("delete"); e.setSelectionRange(a, b); }, [t, a, b]);
  const X = "<img src=x onerror=\"window.__x=1\">'</textarea><script>window.__x=1</script>&amp;";
  try {
    await p.locator("#tabs:not([hidden])").waitFor({ timeout: 15000 }); await w(1200); await p.click('#tabs [data-tab="notes"]'); await p.locator(".ntnew").waitFor(); await w(500);
    await p.click(".ntnew"); await p.locator("#nt-name").waitFor(); await w(450);
    await p.keyboard.type("İlk 😀"); await p.keyboard.press("Enter"); await p.locator('[data-act="nt-new"]').waitFor();
    check(db.note_folders.length === 1 && db.note_folders[0].name === "İlk", "Enter saves the folder, without the emoji: " + JSON.stringify(db.note_folders.map((x) => x.name)));
    await p.click('[data-act="nt-back"]'); await p.locator('[data-act="nt-open"]').waitFor();
    for (const n of ["ILK", "ılk", "ilk ", "\u200B\u200D", "👨‍👩‍👧"]) { await p.click(".ntnew"); await p.locator("#nt-name").waitFor(); await w(450); await p.fill("#nt-name", n); await p.click('[data-act="nt-fsave"]'); await w(150);
      check(!!await err() && db.note_folders.length === 1, "refused as a folder name: " + JSON.stringify(n)); await p.keyboard.press("Escape"); await p.locator("#nt-name").waitFor({ state: "detached" }); await w(300); }
    await p.click('[data-act="nt-open"]'); await p.locator('[data-act="nt-new"]').waitFor(); await p.click(".ntnew"); await p.locator("#nt-title").waitFor(); await w(450);
    await p.keyboard.type(X.slice(0, 100)); await p.keyboard.press("Enter"); check(await p.evaluate(() => document.activeElement.id) === "nt-body", "Enter in the title goes to the text");
    await p.keyboard.type("salam dunya"); for (let i = 0; i < 5; i++) await p.keyboard.press("ArrowLeft");
    await p.keyboard.insertText("😀"); check(await V("nt-body") === "salam dunya|6", "an emoji in the middle: gone, the cursor stays: " + await V("nt-body"));
    check(await p.locator("#nt-emo").isVisible(), "the person is told why");
    await p.keyboard.press("Control+z"); check(!/dunya/.test(await V("nt-body")), "undo still works");
    await reset("abc def", 0, 3); await p.keyboard.insertText("😀"); check(await V("nt-body") === "abc def|0", "the selected text is not lost: " + await V("nt-body"));
    await p.keyboard.insertText("قُلْ 📖 x → ه\u200D"); check((await V("nt-body")).startsWith("قُلْ  x → ه\u200D def|"), "a mixed paste keeps the text: " + await V("nt-body"));
    await p.evaluate(() => { const e = document.getElementById("nt-body"); e.value = "ab❤️cd"; e.setSelectionRange(4, 4); e.dispatchEvent(new Event("input", { bubbles: true })); });
    check(await V("nt-body") === "abcd|2", "what came without a warning is taken out after: " + await V("nt-body"));
    const c = await p.context().newCDPSession(p), ime = (text) => c.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
    await reset("", 0, 0); await ime("سل"); await ime("سلا"); await c.send("Input.insertText", { text: "سلام" }); check(await V("nt-body") === "سلام|4", "a composed Arabic word is whole: " + await V("nt-body"));
    await reset("", 0, 0); await ime("urek"); await ime("❤️"); check(/❤/.test(await V("nt-body")), "a word being composed is not touched"); await p.evaluate(() => document.getElementById("nt-title").focus()); await w(60);
    check(await V("nt-body") === "|0", "a predicted emoji goes at the end of the composition: " + await V("nt-body"));
    await reset("", 0, 0); await ime("ab😀"); await c.send("Input.insertText", { text: "ab😀" }); await w(60); check(await V("nt-body") === "ab|2", "a word with a predicted emoji is not doubled: " + await V("nt-body"));
    await p.evaluate(() => { const e = document.getElementById("nt-body"); e.focus(); e.value = ""; }); await p.keyboard.insertText("söz ".repeat(5001));
    check((await V("nt-body")).length > 20001, "a long paste is not cut silently"); await p.click('[data-act="nt-save"]'); await w(200); check(/20000/.test(await err()) && !db.notes.length, "too long: said at saving: " + await err());
    fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
    const B = "\n  " + X + "\n\n\tبِسْمِ ٱللَّهِ ۝ می‌خواهم\n" + X; await p.fill("#nt-body", B);
    for (const q of ["#nt-body", "#sheet h2"]) { const b = await p.locator(q).boundingBox(), n = p.context().pages().length, u = p.url();
      for (const type of ["dragEnter", "dragOver", "drop"]) await c.send("Input.dispatchDragEvent", { type, x: b.x + 40, y: b.y + 12, data: { items: [], files: [png], dragOperationsMask: 1 } }); await w(400);
      check(p.context().pages().length === n && p.url() === u && (await V("nt-body")).startsWith(B), "a file dropped on " + q + " changes nothing"); }
    await p.click('[data-act="nt-save"]'); await p.locator('[data-act="nt-view"]').waitFor(); await p.locator("#nt-body").waitFor({ state: "detached" }); await w(300);
    check(db.notes.length === 1 && db.notes[0].body === B, "saved sign by sign: " + JSON.stringify(db.notes.map((x) => x.body.slice(0, 20))));
    await p.click('[data-act="nt-view"]'); await p.locator(".nttext").waitFor(); await w(400);
    check((await p.evaluate(() => [...document.querySelectorAll(".nttext p")].map((e) => e.textContent).join("\n"))) === B.split("\n").map((l) => l.trim() ? l : "").join("\n"), "read as it was written, HTML is text");
    check(await p.evaluate(() => getComputedStyle(document.querySelector(".nttext p")).whiteSpace.startsWith("pre-wrap")), "spaces at the start of a line are seen");
    await p.click('[data-act="nt-edit"]'); await p.locator("#nt-body").waitFor(); await w(400); check((await V("nt-body")).startsWith(B + "|"), "the first empty line is there when it is opened again");
    // the draft, the folder and the toast with the same HTML
    await p.fill("#nt-title", X.slice(0, 100) + "2"); await w(600); await p.keyboard.press("Escape"); await p.locator("#nt-body").waitFor({ state: "detached" }); await w(500); await p.click('[data-act="nt-back"]'); await p.click('[data-act="nt-open"]'); await p.locator(".draftbox").waitFor(); check((await p.locator(".draftbox").textContent()).includes("<img src=x"), "the draft line is text");
    await p.click('[data-act="nt-fold"]'); await p.locator("#nt-name").waitFor(); await w(450); await p.fill("#nt-name", X.slice(0, 60)); await p.click('[data-act="nt-fsave"]'); await p.locator("#nt-name").waitFor({ state: "detached" }); await w(400);
    await p.click('[data-act="nt-back"]'); await w(400);
    check(await p.evaluate(() => !window.__x && !document.querySelector("#main img,#top img,#sheet img,#toast img,#main script")), "no HTML from a name or a text is run");
    check(!s.errors.length, "no errors: " + s.errors.join("; "));
  } finally { try { fs.unlinkSync(png); } catch (e) {} await s.close(); }
};
