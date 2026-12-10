#!/usr/bin/env node
// بناء «جسر إنجاز» حزمة CRX3 موقّعة + updates.xml للتوزيع المؤسسي (سياسة Chrome/Edge بمصدر تحديث ذاتي الاستضافة).
// المفتاح الخاص يبقى عند المالك فقط: هذا السكربت لا يولّده ولا ينسخه، ويرفض أي مفتاح داخل مجلد المستودع.
// الاستعمال (ويندوز وماك ولينكس، Node 20+ بلا حزم إضافية):
//   node tools/bridge-crx.mjs --key <مسار-المفتاح.pem> [--out <مجلد-الناتج>] [--base https://injazkwt.com/bridge-dist/]
// الناتج: jaliyat-bridge.crx وupdates.xml ومعرّف الإضافة (ID) الذي يوضع في السياسة. يُرفعان كما هما إلى base.
import { createHash, createPrivateKey, createPublicKey, sign } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BRIDGE = path.join(ROOT, "bridge");
const FILES = ["manifest.json", "sw.js", "page.js", "wq.js", "upload-check.js", "sched.js", "icon.png"]; // 3.0: بلا copilot.js، ومعه فحص المرفقات؛ 3.0.1: sched.js (موعد المزامنة)

// ===== ZIP (بلا مكتبات): أسماء بشرطة مائلة أمامية، وتاريخ ثابت ليكون الناتج متطابقًا على كل نظام =====
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(entries) { // entries: [{ name, data: Buffer }]
  const local = [], central = []; let off = 0;
  for (const { name, data } of entries) {
    const n = Buffer.from(name.replace(/\\/g, "/"), "utf8"), z = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt16LE(0, 10); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26); h.writeUInt16LE(0, 28);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt16LE(0, 12); c.writeUInt16LE(0x21, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    local.push(h, n, z); central.push(c, n); off += 30 + n.length + z.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...local, cd, e]);
}

// ===== CRX3 =====
const varint = n => { const o = []; while (n > 127) { o.push((n & 127) | 128); n = Math.floor(n / 128); } o.push(n); return Buffer.from(o); };
const field = (no, b) => Buffer.concat([varint(no * 8 + 2), varint(b.length), b]); // نوع 2 = bytes
export const spkiOf = key => createPublicKey(key).export({ type: "spki", format: "der" });
export const crxIdBytes = spki => createHash("sha256").update(spki).digest().subarray(0, 16);
export const extId = spki => [...crxIdBytes(spki).toString("hex")].map(h => String.fromCharCode(97 + parseInt(h, 16))).join("");
export function crx3(archive, pem) {
  const key = createPrivateKey(pem); if (key.asymmetricKeyType !== "rsa") throw new Error("المفتاح يجب أن يكون RSA (openssl genrsa -out key.pem 2048)");
  const spki = spkiOf(key), signed = field(1, crxIdBytes(spki)); // SignedData { crx_id = 1 }
  const len = Buffer.alloc(4); len.writeUInt32LE(signed.length);
  const sig = sign("sha256", Buffer.concat([Buffer.from("CRX3 SignedData\x00", "binary"), len, signed, archive]), key);
  const header = Buffer.concat([field(2, Buffer.concat([field(1, spki), field(2, sig)])), field(10000, signed)]); // sha256_with_rsa = 2, signed_header_data = 10000
  const pre = Buffer.alloc(12); pre.write("Cr24", 0, "ascii"); pre.writeUInt32LE(3, 4); pre.writeUInt32LE(header.length, 8);
  return { crx: Buffer.concat([pre, header, archive]), id: extId(spki) };
}
const xml = s => String(s).replace(/&/g, "&amp;").replace(/'/g, "&apos;").replace(/</g, "&lt;");
export const updatesXml = (id, version, codebase) => `<?xml version='1.0' encoding='UTF-8'?>
<gupdate xmlns='http://www.google.com/update2/response' protocol='2.0'>
  <app appid='${xml(id)}'>
    <updatecheck codebase='${xml(codebase)}' version='${xml(version)}' />
  </app>
</gupdate>
`;

export function build({ key, out, base = "https://injazkwt.com/bridge-dist/" }) {
  if (!key) throw new Error("حدّد مسار المفتاح الخاص: --key <path.pem>");
  const k = path.resolve(key), rel = path.relative(ROOT, k);
  if (!rel.startsWith("..") && !path.isAbsolute(rel)) throw new Error("المفتاح الخاص داخل مجلد المستودع: انقله خارجه (لا يُحفظ في Git أبدًا)");
  if (!/^https:\/\/[^/]+\/(?:[^?#]*\/)?$/.test(base)) throw new Error("--base يجب أن يكون رابط https ينتهي بـ /");
  const pem = fs.readFileSync(k, "utf8");
  const manifest = JSON.parse(fs.readFileSync(path.join(BRIDGE, "manifest.json"), "utf8"));
  manifest.update_url = base + "updates.xml"; // التحديث التلقائي من الخادم المؤسسي
  const entries = FILES.map(f => ({ name: f, data: f === "manifest.json" ? Buffer.from(JSON.stringify(manifest, null, 2) + "\n") : fs.readFileSync(path.join(BRIDGE, f)) }));
  const { crx, id } = crx3(zip(entries), pem);
  const dir = path.resolve(out || path.join(os.tmpdir(), "jaliyat-bridge-crx")); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "jaliyat-bridge.crx"), crx);
  fs.writeFileSync(path.join(dir, "updates.xml"), updatesXml(id, manifest.version, base + "jaliyat-bridge.crx"));
  return { id, version: manifest.version, dir, update_url: manifest.update_url, bytes: crx.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf("--" + n); return i >= 0 ? a[i + 1] : undefined; };
  try {
    const r = build({ key: opt("key"), out: opt("out"), base: opt("base") });
    console.log(`تم: الإصدار ${r.version}\nمعرّف الإضافة (ID): ${r.id}\nرابط التحديث: ${r.update_url}\nالملفات: ${path.join(r.dir, "jaliyat-bridge.crx")} و${path.join(r.dir, "updates.xml")}`);
  } catch (e) { console.error("خطأ: " + e.message); process.exit(1); }
}
