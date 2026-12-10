// بناء CRX3 للتوزيع المؤسسي: التوقيع يتحقق بالمفتاح العام، والمعرّف مشتق منه، وupdate_url مضاف، والمفتاح داخل المستودع مرفوض.
// المفتاح هنا مؤقت للاختبار فقط (يُولَّد في الذاكرة ويُحذف)، وليس مفتاح المالك.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), os = require("node:os"), crypto = require("node:crypto"), zlib = require("node:zlib");
const ROOT = path.join(__dirname, "..", "..");
const mod = () => import(path.join(ROOT, "tools/bridge-crx.mjs"));
const readVar = (b, i) => { let n = 0, m = 1, x; do { x = b[i++]; n += (x & 127) * m; m *= 128; } while (x & 128); return [n, i]; };
const fields = b => { const o = []; for (let i = 0; i < b.length;) { let k, l; [k, i] = readVar(b, i); [l, i] = readVar(b, i); o.push([k >> 3, b.subarray(i, i + l)]); i += l; } return o; };

test("CRX3: صيغة صحيحة، توقيع سليم، معرّف مشتق من المفتاح، وupdates.xml يطابق", async () => {
  const { build, extId } = await mod();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "crx-test-")), key = path.join(tmp, "k.pem");
  try {
    fs.writeFileSync(key, crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }));
    const r = build({ key, out: path.join(tmp, "out"), base: "https://injazkwt.com/bridge-dist/" });
    const crx = fs.readFileSync(path.join(r.dir, "jaliyat-bridge.crx"));
    assert.equal(crx.subarray(0, 4).toString(), "Cr24"); assert.equal(crx.readUInt32LE(4), 3);
    const hl = crx.readUInt32LE(8), header = fields(crx.subarray(12, 12 + hl)), archive = crx.subarray(12 + hl);
    const proof = fields(header.find(f => f[0] === 2)[1]), spki = proof.find(f => f[0] === 1)[1], sig = proof.find(f => f[0] === 2)[1], signed = header.find(f => f[0] === 10000)[1];
    const len = Buffer.alloc(4); len.writeUInt32LE(signed.length);
    const ok = crypto.verify("sha256", Buffer.concat([Buffer.from("CRX3 SignedData\x00", "binary"), len, signed, archive]), crypto.createPublicKey({ key: spki, format: "der", type: "spki" }), sig);
    assert.ok(ok, "التوقيع يتحقق");
    assert.deepEqual(fields(signed)[0][1], crypto.createHash("sha256").update(spki).digest().subarray(0, 16));
    assert.equal(r.id, extId(spki)); assert.match(r.id, /^[a-p]{32}$/);
    // manifest داخل الحزمة يحمل update_url، وبقية الملفات مطابقة لمجلد bridge
    const names = []; let i = 0;
    while (archive.readUInt32LE(i) === 0x04034b50) { const cs = archive.readUInt32LE(i + 18), nl = archive.readUInt16LE(i + 26), name = archive.subarray(i + 30, i + 30 + nl).toString();
      const data = zlib.inflateRawSync(archive.subarray(i + 30 + nl, i + 30 + nl + cs)); names.push(name);
      if (name === "manifest.json") { const m = JSON.parse(data); assert.equal(m.update_url, "https://injazkwt.com/bridge-dist/updates.xml"); assert.equal(m.version, r.version); }
      else assert.deepEqual(data, fs.readFileSync(path.join(ROOT, "bridge", name)), name);
      i += 30 + nl + cs; }
    assert.deepEqual(names.sort(), ["icon.png", "manifest.json", "page.js", "sched.js", "sw.js", "upload-check.js", "wq.js"]);
    const x = fs.readFileSync(path.join(r.dir, "updates.xml"), "utf8");
    assert.match(x, new RegExp(`appid='${r.id}'`)); assert.match(x, /codebase='https:\/\/injazkwt\.com\/bridge-dist\/jaliyat-bridge\.crx'/); assert.match(x, new RegExp(`version='${r.version.replace(/\./g, "\\.")}'`));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("CRX: يرفض مفتاحًا داخل المستودع، وبلا مفتاح، ورابطًا غير https", async () => {
  const { build } = await mod();
  assert.throws(() => build({ key: path.join(ROOT, "key.pem") }), /داخل مجلد المستودع/);
  assert.throws(() => build({}), /مسار المفتاح/);
  assert.throws(() => build({ key: path.join(os.tmpdir(), "x.pem"), base: "http://injazkwt.com/bridge-dist/" }), /https/);
  assert.ok(!fs.readdirSync(ROOT).some(f => /\.pem$|\.crx$/.test(f)), "لا مفتاح ولا حزمة في جذر المستودع");
});
