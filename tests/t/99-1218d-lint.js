// 18.12 (c2, static analysis): cheap structural checks of every inline script of index.html and of sw.js, without
// network or ESLint (acorn only). Each is a classic ES5 bug that no screen test sees until the one path runs:
// 1) the whole script parses as ES5 (an old WebView refuses the whole app on one let / => / `…`);
// 2) a function declared twice in the same scope — the later one silently replaces the earlier everywhere;
//    also a function and a var of the same name in one scope;
// 3) an implicit global: assignment (=, ++, for-in) to a name declared nowhere — a ReferenceError in the strict
//    main script, a leaking global elsewhere;
// 4) a call of a top-level function whose name is hidden by a local var / parameter of an enclosing function
//    (hoisting hides it in the WHOLE function, also above the var line) — «x is not a function»;
// 5) a duplicate key in an object literal (RUD dictionary included: strict mode on old Android refuses it);
// 6) load order: a statement of the main script that runs at start (directly or through the top-level functions it
//    calls) reads a top-level var whose initialiser comes only later in the file (it would be undefined then).
// ESLint (core rules, ES5) over the same scripts found no real bug on 18.12; this keeps the cheapest classes out.
const fs = require("fs"), path = require("path");
const acorn = require("acorn");
const { check } = require("../lib");

function kids(n) { const out = []; for (const k in n) { if (k === "loc" || k === "start" || k === "end") continue; const v = n[k];
  if (Array.isArray(v)) v.forEach((x) => { if (x && typeof x.type === "string") out.push(x); }); else if (v && typeof v.type === "string") out.push(v); } return out; }
const isFn = (n) => n.type === "FunctionDeclaration" || n.type === "FunctionExpression";
// the names one function (or the program) declares: params, vars (hoisted out of blocks), inner function declarations
function scopeOf(fn) { const decl = {}, fnDecl = {};
  (fn.params || []).forEach((p) => { decl[p.name] = "param"; });
  if (fn.type === "FunctionExpression" && fn.id) decl[fn.id.name] = decl[fn.id.name] || "fnname";
  (function go(n) { for (const c of kids(n)) {
    if (c.type === "FunctionDeclaration") { (fnDecl[c.id.name] = fnDecl[c.id.name] || []).push(c.loc.start.line); decl[c.id.name] = "fn"; continue; }
    if (c.type === "FunctionExpression") continue;
    if (c.type === "VariableDeclarator") { if (!decl[c.id.name] || decl[c.id.name] === "fnname") decl[c.id.name] = c.init && c.init.type === "FunctionExpression" ? "fnvar" : "var"; }
    if (c.type === "CatchClause") { decl[c.param.name] = decl[c.param.name] || "catch"; }
    go(c); } })(fn.type === "Program" ? fn : fn.body);
  return { decl, fnDecl }; }

function analyse(code, name, globalNames, isMain) {
  const bad = [], ast = acorn.parse(code, { ecmaVersion: 5, locations: true, sourceType: "script" });
  const at = (n) => name + ":" + n.loc.start.line;
  // 2) duplicates; var + function of one name
  (function each(n) { if (n.type === "Program" || isFn(n)) { const s = scopeOf(n);
      for (const k in s.fnDecl) if (s.fnDecl[k].length > 1) bad.push(name + ": function " + k + " declared " + s.fnDecl[k].length + "× (lines " + s.fnDecl[k].join(", ") + ")");
      (function vars(m) { for (const c of kids(m)) { if (isFn(c)) continue; if (c.type === "VariableDeclarator" && s.fnDecl[c.id.name]) bad.push(at(c) + ": var " + c.id.name + " and function " + c.id.name + " in one scope"); vars(c); } })(n.type === "Program" ? n : n.body); }
    kids(n).forEach(each); })(ast);
  // the top-level names of a plain script are globals for the later scripts
  const progScope = scopeOf(ast);
  Object.keys(progScope.decl).forEach((k) => { globalNames[k] = 1; });
  // 3) + 4) walk with the scope chain
  let main = null; // the IIFE body of the main script
  (function walk(n, chain) {
    if (n.type === "Program" || isFn(n)) { const s = scopeOf(n); chain = chain.concat([s.decl]);
      if (isMain && !main && n.type === "FunctionExpression" && n.body.body.length > 100) main = { fn: n, decl: s.decl }; }
    const resolve = (id) => { for (let i = chain.length - 1; i >= 0; i--) if (chain[i][id]) return { kind: chain[i][id], depth: i }; return null; };
    const assign = (id, node) => { if (id.type !== "Identifier") return; if (!resolve(id.name) && !globalNames[id.name]) bad.push(at(node) + ": assignment to undeclared " + id.name + " (implicit global)"); };
    if (n.type === "AssignmentExpression") assign(n.left, n);
    if (n.type === "UpdateExpression") assign(n.argument, n);
    if (n.type === "ForInStatement") assign(n.left, n);
    if (n.type === "CallExpression" && n.callee.type === "Identifier" && main) {
      const r = resolve(n.callee.name);
      if (r && (r.kind === "var" || r.kind === "param" || r.kind === "catch") && main.decl[n.callee.name] === "fn" && chain[r.depth] !== main.decl)
        bad.push(at(n) + ": call " + n.callee.name + "() reaches a local " + r.kind + ", not the top-level function");
    }
    // 5) duplicate keys
    if (n.type === "ObjectExpression") { const seen = {};
      n.properties.forEach((p) => { const k = p.key.type === "Identifier" ? p.key.name : String(p.key.value);
        if (Object.prototype.hasOwnProperty.call(seen, k)) bad.push(at(p) + ": duplicate key " + JSON.stringify(k.slice(0, 60))); seen[k] = 1; }); }
    kids(n).forEach((c) => walk(c, chain));
  })(ast, []);
  // 6) load order in the main script
  if (main) { const body = main.fn.body.body, initAt = {}, fns = {};
    body.forEach((st) => { if (st.type === "VariableDeclaration") st.declarations.forEach((d) => { if (d.init && initAt[d.id.name] == null) initAt[d.id.name] = st.start; });
      if (st.type === "FunctionDeclaration") fns[st.id.name] = st; });
    const reads = (node, seen, out) => { (function go(n) { for (const c of kids(n)) {
        if (isFn(c)) continue;
        if (c.type === "Identifier") { if (!((n.type === "Property" && c === n.key && !n.computed) || (n.type === "MemberExpression" && c === n.property && !n.computed))) out.add(c.name); continue; }
        if (c.type === "CallExpression" && c.callee.type === "Identifier" && fns[c.callee.name] && !seen.has(c.callee.name)) { seen.add(c.callee.name); go(fns[c.callee.name].body); }
        go(c); } })(node); return out; };
    body.forEach((st) => { if (st.type === "FunctionDeclaration") return;
      reads({ type: "X", b: st }, new Set(), new Set()).forEach((v) => { if (initAt[v] != null && initAt[v] > st.start) bad.push(at(st) + ": at start reads " + v + " before its initialiser (line " + code.slice(0, initAt[v]).split("\n").length + ")"); }); }); }
  return bad;
}

// the self-test of the checker on small samples (so a broken checker cannot pass silently)
function selfTest() {
  const one = (code, main) => analyse(code, "s", {}, main);
  const wrap = (s) => "(function(){\"use strict\";" + s + Array(120).fill("var q;").join("") + "})();";
  check(one("function a(){}function a(){}").some((x) => /declared 2/.test(x)), "self-test: duplicate function");
  check(one("function f(){x=1}").some((x) => /implicit global/.test(x)), "self-test: implicit global");
  check(one("function f(){for(k in {});}").some((x) => /implicit global/.test(x)), "self-test: for-in global");
  check(!one("var x;function f(){x=1;var y;y++}").length, "self-test: declared names are fine");
  check(one("var o={a:1,'a':2}").some((x) => /duplicate key/.test(x)), "self-test: duplicate key");
  check(one(wrap("function cut(){}function g(){var cut=0;[1].forEach(function(){cut()})}"), true).some((x) => /reaches a local/.test(x)), "self-test: shadowed call");
  check(!one(wrap("function cut(){}function g(){var cut=function(){};cut()}"), true).length, "self-test: local function var is fine");
  check(one(wrap("var a=b();function b(){return z}var z=1;"), true).some((x) => /before its initialiser/.test(x)), "self-test: load order");
  check(!one(wrap("var a={z:1},b=a.z;var z=1;"), true).length, "self-test: keys and members are no reads");
  let es6 = false; try { one("let a=1"); } catch (e) { es6 = true; } check(es6, "self-test: ES6 refused");
}

module.exports = async () => {
  selfTest();
  const root = path.resolve(__dirname, "../.."), html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter((m) => !/\bsrc=/.test(m[1]));
  check(scripts.length >= 3, "inline scripts found: " + scripts.length);
  // names the page may assign without declaring: none but window.* (which is a member, not a name)
  const globalNames = {}, bad = [];
  scripts.forEach((m, i) => {
    let r; try { r = analyse(m[2], "script" + (i + 1), globalNames, i === scripts.length - 1); }
    catch (e) { r = ["script" + (i + 1) + ": not ES5 — " + e.message]; }
    bad.push(...r); });
  try { bad.push(...analyse(fs.readFileSync(path.join(root, "sw.js"), "utf8"), "sw.js", {}, false)); } catch (e) { bad.push("sw.js: not ES5 — " + e.message); }
  check(!bad.length, "static checks:\n  " + bad.slice(0, 30).join("\n  "));
};
