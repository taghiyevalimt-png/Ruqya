// 02.01.2027: tools/dr_restore.js threw away EVERY line of the data dump that begins with «\» (meant for pg_dump's own \restrict /
// \unrestrict). pg_dump --column-inserts writes a note of several lines as it is, so a line of a note that begins with «\» was lost and
// the restored copy differed from the live database. Here a small export is made the way .github/workflows/dr-export.yml makes it, and
// restored: every table must be the same.
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto"), { spawn } = require("child_process");
const { start } = require("../localpg"), { check } = require("../lib"), ROOT = path.join(__dirname, "..", "..");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const enc = (buf, pass) => { const s = crypto.randomBytes(8), k = crypto.pbkdf2Sync(pass, s, 200000, 48, "sha256"), c = crypto.createCipheriv("aes-256-cbc", k.subarray(0, 32), k.subarray(32, 48)); return Buffer.concat([Buffer.from("Salted__"), s, c.update(buf), c.final()]); };
module.exports = async () => {
  const pg = await start(54371), src = "s8dr_src", dst = "s8dr_dst", dir = fs.mkdtempSync(path.join(os.tmpdir(), "s8dr-")); let a, c;
  try {
    a = await pg.conn("postgres"); await a.query("drop database if exists " + src); await a.query("drop database if exists " + dst); await a.query("create database " + src);
    c = await pg.conn(src);
    const schema = "CREATE SCHEMA auth;\nCREATE TABLE auth.users (id integer, email text);\nCREATE TABLE auth.identities (id integer);\nCREATE TABLE public.notes (id integer, body text);\n";
    await c.query(schema);
    const body = "birinci sətir\n\\ ikinci sətir\n\\\\ üçüncü\n'sonuncu' \\n";
    await c.query("insert into public.notes values (1, $1), (2, 'adi')", [body]);
    const ins = (await c.query("select format('INSERT INTO public.notes (id, body) VALUES (%s, ', id) a, replace(body, '''', '''''') b from public.notes order by id")).rows.map((r) => r.a + "'" + r.b + "');").join("\n");
    const q = fs.readFileSync(path.join(ROOT, "tools", "dr_manifest.sql"), "utf8"), mf = (await c.query(q)).rows.map((r) => r.tbl + "|" + r.rows + "|" + r.hash).join("\n") + "\n";
    // as pg_dump 17.6+: its own psql-only lines at the top and at the end of each dump
    const tok = "AbC123xyz", wrap = (s) => "\\restrict " + tok + "\n\nSET standard_conforming_strings = on;\n\n" + s + "\n\n\\unrestrict " + tok + "\n";
    const data = Buffer.from(wrap(ins) + wrap("")), pass = crypto.randomBytes(32).toString("hex"), kp = crypto.generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
    const put = (f, b) => fs.writeFileSync(path.join(dir, f), b);
    put("schema.sql", wrap("CREATE SCHEMA public;\n" + schema)); put("data.sql.enc", enc(data, pass)); put("manifest.tsv.enc", enc(Buffer.from(mf), pass)); put("data.sql.sha256", sha(data) + "\n");
    put("key.txt.enc", crypto.publicEncrypt({ key: kp.publicKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(pass + "\n")));
    put("SHA256SUMS", ["data.sql.enc", "key.txt.enc", "schema.sql", "manifest.tsv.enc"].map((f) => sha(fs.readFileSync(path.join(dir, f))) + "  " + f).join("\n") + "\n");
    put("priv.pem", kp.privateKey);
    const r = await new Promise((ok) => { let o = ""; const p = spawn(process.execPath, [path.join(ROOT, "tools", "dr_restore.js"), "--dir", dir, "--key", path.join(dir, "priv.pem"), "--port", String(process.env.RUQYA_PG_PORT || 54371), "--db", dst]); p.stdout.on("data", (d) => { o += d; }); p.stderr.on("data", (d) => { o += d; }); p.on("close", (code) => ok({ code, o })); });
    check(/tables compared: 3/.test(r.o), "the restore ran to the comparison: " + r.o.slice(-500));
    check(r.code === 0 && /OK {3}public\.notes/.test(r.o), "a line of a note that begins with a backslash is restored: " + r.o.slice(-500));
  } finally { if (c) await c.end().catch(() => {}); if (a) { for (const d of [src, dst]) await a.query("drop database if exists " + d).catch(() => {}); await a.end().catch(() => {}); } fs.rmSync(dir, { recursive: true, force: true }); await pg.stop(); }
};
