// D-12: قراءة الإكسل المرفوع محصورة في عامل معزول بمهلة؛ لا XLSX.read في صفحة الموظف
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "..", ".."), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8"), XLSX = require(path.join(ROOT, "vendor/xlsx@0.18.5/xlsx.full.min.js"));
const oldRead = buf => { const wb = XLSX.read(buf, { type: "array" }); return wb.SheetNames.slice(0, 6).map(n => `## ورقة: ${n}\n` + XLSX.utils.sheet_to_csv(wb.Sheets[n], { blankrows: false }).split("\n").slice(0, 500).join("\n")).join("\n\n"); };
const inWorker = buf => { const out = [], self = { postMessage: m => out.push(m) }, ctx = vm.createContext({ self, console, Uint8Array, ArrayBuffer, TextDecoder });
  ctx.importScripts = f => vm.runInContext(rd(f), ctx); vm.runInContext(rd("xlsx-read.worker.js"), ctx); self.onmessage({ data: buf }); return out; };
const book = () => { const wb = XLSX.utils.book_new(); for (let i = 1; i <= 7; i++) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["الاسم", "المسجد"], ...Array.from({ length: 600 }, (_, r) => [`شخص ${r}`, i])]), "ورقة " + i); return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" })); };
test("العامل يعطي النص نفسه الذي كانت تعطيه القراءة السابقة", () => { const b = book(), [m] = inWorker(b); assert.equal(m.ok, true); assert.equal(m.text, oldRead(b)); assert.ok(m.text.includes("شخص 498")); assert.ok(!m.text.includes("ورقة 7")); });
test("ملف تالف يعود خطأً لا انهيارًا", () => { const [m] = inWorker(new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3])); assert.equal(m.ok, false); });
test("لا قراءة XLSX في وحدات الصفحة", () => { for (const f of fs.readdirSync(path.join(ROOT, "src/modules")).filter(f => f.endsWith(".js"))) assert.ok(!/XLSX\.read\b/.test(rd("src/modules/" + f)), f); assert.ok(!/XLSX\.read\b/.test(rd("src/base/index.html"))); });
test("المهلة تُنهي العامل، والرد غير النصي مرفوض", async () => {
  const src = rd("src/modules/add60.js"), i = src.indexOf("function xlsxText"), code = src.slice(i, src.indexOf("/* استخراج النص من الإكسل", i)); let killed = 0;
  const mk = reply => new Function("Worker", "document", code + "; return xlsxText")(class { postMessage() { if (reply) setTimeout(() => this.onmessage({ data: reply })); } terminate() { killed++; } }, { baseURI: "https://x.test/" });
  await assert.rejects(mk(null)(new ArrayBuffer(1), 20), /وقتًا أطول/); await assert.rejects(mk({ ok: true, text: {} })(new ArrayBuffer(1), 500)); assert.equal(await mk({ ok: true, text: "أ" })(new ArrayBuffer(1), 500), "أ"); assert.equal(killed, 3);
});
