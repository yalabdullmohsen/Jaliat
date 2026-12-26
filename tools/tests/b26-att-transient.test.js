// B26: مرفقات وثيقة مؤقتة، والنسخ الخارجي يوقّع الروابط دفعات ويستثني المؤقت.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", ".."), R = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const mod = import(path.join(ROOT, "supabase/functions/_shared/backup_storage.ts"));
function fake(tree) { // tree: { bucket: { path: etag } }
  const c = { list: 0, sign: 0, single: 0 };
  return { c, from: b => ({
    list: async (pre, o) => { c.list++; const seen = new Map(); for (const [p, e] of Object.entries(tree[b])) { if (pre && !p.startsWith(pre + "/")) continue; const rest = pre ? p.slice(pre.length + 1) : p, [h, ...t] = rest.split("/");
      seen.set(h, t.length ? { name: h, id: null } : { name: h, id: p, metadata: { size: 5, eTag: e, mimetype: "application/pdf" } }); } return { data: [...seen.values()].slice(o.offset, o.offset + o.limit) }; },
    createSignedUrl: async () => { c.single++; return {}; },
    createSignedUrls: async ps => { c.sign++; return { data: ps.map(p => p.includes("bad") ? { path: p, error: "x" } : { path: p, signedUrl: "u:" + p }) }; } }) };
}
test("backup-storage: 1200 ملف بثلاثة طلبات توقيع، وكل ملف له رابطه، ولا توقيع مفرد", async () => {
  const { inventory } = await mod, t = {}; for (let i = 0; i < 1200; i++) t[`a${i % 30}/${i}.pdf`] = "e" + i;
  const st = fake({ requests: t }), r = await inventory(st, [{ id: "requests" }]);
  assert.equal(r.files.length, 1200); assert.ok(r.files.every(f => f.url === "u:" + f.path)); assert.equal(st.c.sign, 3); assert.equal(st.c.single, 0);
});
test("backup-storage: المخزن المؤقت خارج النسخ ويُذكر، ويُضم عند الطلب الصريح", async () => {
  const { inventory } = await mod, tree = { requests: { "x.pdf": "1" }, "wq-att": { "5/1.pdf": "2" } }, B = [{ id: "requests" }, { id: "wq-att" }];
  const a = await inventory(fake(tree), B); assert.deepEqual(a.files.map(f => f.path), ["x.pdf"]); assert.deepEqual(a.skipped, [{ bucket: "wq-att", note: "transient" }]);
  assert.equal((await inventory(fake(tree), B, { transient: true })).files.length, 2);
});
test("backup-storage: التفاضلي لا يوقّع ما لم يتغيّر، ويوقّع ما تغيّرت بصمته", async () => {
  const { inventory } = await mod, st = fake({ requests: { "a.pdf": "1", "b.pdf": "2new" } });
  const r = await inventory(st, [{ id: "requests" }], { known: [{ bucket: "requests", path: "a.pdf", etag: "1" }, { bucket: "requests", path: "b.pdf", etag: "2" }] });
  assert.deepEqual(r.files.map(f => [f.path, !!f.unchanged, f.url]), [["a.pdf", true, undefined], ["b.pdf", false, "u:b.pdf"]]);
});
test("backup-storage: رابط ناقص يفشل النسخة ولا يُخفى", async () => { const { inventory } = await mod; await assert.rejects(inventory(fake({ requests: { "bad.pdf": "1" } }), [{ id: "requests" }])); });
test("wq-att-clean: لا مدخلات من المستدعي، ومخزن wq-att وحده، والقاعدة تختار وتؤكد", () => {
  const s = R("supabase/functions/wq-att-clean/index.ts"); assert.doesNotMatch(s, /req\.json|req\.text/);
  assert.deepEqual([...s.matchAll(/storage\.from\("([^"]+)"\)/g)].map(m => m[1]), ["wq-att"]); assert.match(s, /wq_att_purge_next/); assert.match(s, /wq_att_purge_done/);
});
test("الترحيل: آخر نسخة لا تُحذف إلا بنص غير مقصوص واستخراج وتحقق من الأصل ونسخة خارجية بعدها", () => {
  const s = R("docs/migrations/2026-12-15_b26_att_transient.sql"), f = s.slice(s.indexOf("function public.wq_att_purge_next"), s.indexOf("function public.wq_att_purge_done"));
  for (const k of ["l.text_at is not null", "l.extracted_at is not null", "l.origin_verified_at is not null", "not in (20000, 60000)", "bk.at > l.text_at", "not f.keep"]) assert.ok(f.includes(k), k);
  assert.doesNotMatch(s, /delete from storage\.objects/i);
});
function wqFns() { const s = R("bridge/wq.js"), cut = (a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
  const body = cut("  const attRef = u =>", "  async function attOf(");
  return new Function("location", "URL", body + "; return { attRef, attKey, md5 };")({ origin: "https://w.example" }, URL); }
test("الجسر 3.1: رابطا العرض والتنزيل للمرفق نفسه مفتاح واحد، ورقم المرفق يُستخرج", () => {
  const { attKey, attRef } = wqFns(), u = (a, q) => `https://w.example/api/documents/149734/attachments/${a}/content?inline=${q}`;
  assert.equal(attKey(u(172694, true)), attKey(u(172694, false))); assert.notEqual(attKey(u(1, true)), attKey(u(2, true))); assert.equal(attRef(u(172694, true)), "172694");
  assert.equal(attKey("https://w.example/files/a.pdf?inline=true"), attKey("https://w.example/files/a.pdf")); assert.notEqual(attKey("https://w.example/getfile?id=1"), attKey("https://w.example/getfile?id=2"));
});
test("الجسر 3.1: MD5 يطابق مكتبة Node على أحجام حدّية", () => {
  const { md5 } = wqFns(), c = require("node:crypto");
  for (const n of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 1000, 1048577]) { const b = c.randomBytes(n); assert.equal(md5(new Uint8Array(b)), c.createHash("md5").update(b).digest("hex"), "n=" + n); }
});
test("backup-storage: صوت محفوظ على الويندوز لا يُنسخ إلى الماك، وغيره يُنسخ", async () => { const { inventory } = await mod; const r = await inventory(fake({ requests: { "a.m4a": "1", "b.m4a": "2" } }), [{ id: "requests" }], { kept: ["a.m4a"] }); assert.deepEqual(r.files.map(f => f.path), ["b.m4a"]); assert.equal(r.skipped[0].note, "audio 1"); });
