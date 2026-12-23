/* مراجعة 21/12/2026: ترحيل req_file_ok، حارس الاعتماد التلقائي، مفتاح إيقاف واتساب، وجدول تصنيف الدوال */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../.."), rd = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const strip = s => s.replace(/--[^\n]*/g, "");

test("ترحيل req_file_ok: حصر السياسات الثلاث أولًا، ثم منح المسجّلين، ثم سحب anon", () => {
  const s = strip(rd("docs/migrations/2026-12-21_req_file_ok_authenticated_only.sql"));
  const at = n => s.indexOf(n);
  for (const p of ["members upload visit photos", "members read request files", "editors upload request files"])
    assert.match(s, new RegExp(`alter policy "${p}" on storage\\.objects to authenticated`), p);
  const lastAlter = s.lastIndexOf("alter policy"), grant = at("grant execute on function public.req_file_ok"), rev = at("revoke all on function public.req_file_ok");
  assert.ok(lastAlter < grant && grant < rev, "الترتيب: السياسات ثم المنح ثم السحب");
  assert.match(s, /revoke all on function public\.req_file_ok\(text, text, boolean\) from public, anon/);
});

test("ترحيل req_file_ok له تراجع كامل", () => {
  const d = strip(rd("docs/migrations/2026-12-21_req_file_ok_authenticated_only.down.sql"));
  assert.equal((d.match(/to public;/g) || []).length, 3);
  assert.match(d, /grant execute on function public\.req_file_ok\(text, text, boolean\) to anon/);
});

test("حارس الاعتماد التلقائي: ملف تحقق حي قراءة فقط يغطي المنسق والنائب", () => {
  const s = rd("tools/sql/portal_auto_coord_guard.sql"), c = strip(s);
  assert.ok(!/\b(grant|revoke|alter|drop|insert\s+into|update\s+\w+\s+set|delete\s+from)\b/i.test(c.replace(/'[^']*'/g, "''")), "قراءة فقط");
  assert.match(s, /kind in \('coord', 'deputy'\)/); assert.match(s, /يحتاج قرار الموظف/);
});

test("دالتا واتساب: مفتاح الإيقاف قبل أي سر أو كتابة أو اتصال خارجي", () => {
  const first = { "wa-send": ['from("app_secrets")', "graph.facebook.com", 'from("wa_messages")', "getUser()"], "wa-webhook": ["await secrets()", "req.text()", 'from("wa_messages")'] };
  for (const f of Object.keys(first)) {
    const s = rd(`supabase/functions/${f}/index.ts`), body = s.slice(s.indexOf("Deno.serve")), k = body.indexOf('eq("key", "whatsapp")');
    assert.ok(k > 0, f + ": المفتاح موجود داخل المعالج");
    for (const x of first[f]) { const i = body.indexOf(x); assert.ok(i > k, `${f}: ${x} يجب أن يلي المفتاح`); }
  }
  assert.match(rd("supabase/functions/wa-send/index.ts"), /code: "disabled" \}, 503/);
  assert.match(rd("supabase/functions/wa-webhook/index.ts"), /"disabled", \{ status: 503 \}/);
});

test("جدول تصنيف الدوال الـ242 كامل، وكل غلاف مفحوص له ملاحظة", () => {
  const rows = rd("docs/security/functions-authenticated-2026-12-21.md").split("\n").filter(l => l.startsWith("| ") && !l.startsWith("| الدالة") ).map(l => l.split(" | ").map(x => x.trim().replace(/^\||\|$/g, "").trim()));
  assert.equal(rows.length, 242);
  const wrap = rows.filter(r => r[3].includes("غلاف/منطقي"));
  assert.equal(wrap.length, 26); for (const r of wrap) assert.ok(r[4].length > 5, r[0] + ": ملاحظة الفحص");
  assert.ok(rows.every(r => r[5] === "نعم"), "كل دالة بـsearch_path مثبت");
});

test("v673: pdf.js بلا eval في كل استدعاء، وحد الدخول لكل اتصال، والتسجيل عالي الجودة", () => {
  for (const f of fs.readdirSync(path.join(ROOT, "src/modules")).filter(f => f.endsWith(".js")))
    for (const m of rd("src/modules/" + f).matchAll(/getDocument\(\{[^}]*\}/g)) assert.match(m[0], /isEvalSupported:false/, f);
  assert.match(rd("docs/migrations/2026-12-23_sec_portal.sql"), /l\.src = ip and not l\.ok/);
  assert.match(rd("portal.html"), /REC_BPS=64000/);
});
