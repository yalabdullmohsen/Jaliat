// JL-SREPORT-PHOTOS: صور ومقاطع من الخطبة أو النشاط. سلوك الواجهة الصرف (portal-sreport.js وadd186.js)،
// وضمانات الخادم في الـmigration الإضافية، ودالة الرفع (غير المنشورة) للفيديو.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const SR = require("../../portal-sreport.js");
const SRP = require("../../src/modules/add186.js");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const TODAY = "2026-11-29";

test("نوع الوسيط: صور (jpg/png/webp/heic) ومقاطع mp4 وmov فقط، بالنوع أو بالامتداد", () => {
  assert.equal(SR.mediaKind({ type: "image/jpeg", name: "a.jpg" }), "image");
  assert.equal(SR.mediaKind({ type: "", name: "IMG_1.HEIC" }), "image");
  assert.equal(SR.mediaKind({ type: "video/quicktime", name: "IMG_2.MOV" }), "video");
  assert.equal(SR.mediaKind({ type: "", name: "clip.mp4" }), "video");
  assert.equal(SR.mediaKind({ type: "video/webm", name: "x.webm" }), null);
  assert.equal(SR.mediaKind({ type: "application/pdf", name: "x.pdf" }), null);
  assert.equal(SR.VID_MAX, 50 * 1024 * 1024, "حد المقطع = حد الملف في الخطة المجانية");
});

test("الترتيب والمدة: تقديم وتأخير بلا خروج عن الحدود، والمدة دقائق:ثوانٍ", () => {
  assert.deepEqual(SR.move(["a", "b", "c"], 2, -1), ["a", "c", "b"]);
  assert.deepEqual(SR.move(["a", "b"], 0, -1), ["a", "b"]); assert.deepEqual(SR.move(["a", "b"], 1, 1), ["a", "b"]);
  assert.equal(SR.fmtDur(83), "1:23"); assert.equal(SR.fmtDur(5), "0:05"); assert.equal(SRP.dur(600), "10:00");
});

test("الرفع القابل للاستئناف: ترويسة TUS بقيم base64 (UTF-8)، وأجزاء 6 م.ب، وإعادة محاولة متدرجة", () => {
  const h = SR.tusMeta({ bucketName: "requests", objectName: "portal/a/b.mp4", contentType: "video/mp4" });
  const o = Object.fromEntries(h.split(",").map(x => { const [k, v] = x.split(" "); return [k, Buffer.from(v, "base64").toString("utf8")]; }));
  assert.deepEqual(o, { bucketName: "requests", objectName: "portal/a/b.mp4", contentType: "video/mp4" });
  assert.equal(SR.CHUNK, 6 * 1024 * 1024); assert.ok(SR.RETRY.length >= 4 && SR.RETRY[0] === 0);
  assert.equal(SR.fp({ name: "v.mov", size: 9, lastModified: 1, type: "video/quicktime" }), "v.mov|9|1|video/quicktime");
});

test("المسودة والإرسال: ما اكتمل رفعه فقط، بالوسم والمدة وصورة المقطع؛ ولا إرسال أثناء الرفع", () => {
  const R = SR.blank(TODAY); assert.deepEqual(R.media, []);
  R.media = [{ kind: "image", path: "portal/a/1.jpg", tag: "خطيب", th: "data:x", p: 1 }, { kind: "video", path: "portal/a/2.mp4", dur: 83.4, poster: "portal/a/3.jpg", tag: "حضور", th: "data:y" },
    { kind: "video", path: "", p: .4, file: {} }];
  assert.deepEqual(SR.payload(R).media, [{ path: "portal/a/1.jpg", kind: "image", tag: "خطيب" }, { path: "portal/a/2.mp4", kind: "video", tag: "حضور", dur: 83, poster: "portal/a/3.jpg" }]);
  assert.ok(SR.check(R, 4, TODAY).media, "مقطع لم يكتمل رفعه يمنع الإرسال");
  const m = {}; const st = { g: k => m[k] || "", s: (k, v) => { m[k] = v; } };
  SR.saveDraft(st, "x", R); const D = SR.loadDraft(st, "x");
  assert.equal(D.media.length, 2); assert.equal(D.media[0].th, "data:x"); assert.equal(D.media[1].file, undefined);
  assert.deepEqual(SR.fromPrev({ id: 1, khatib: "أ ب", data: { media: [{ path: "p" }] } }, TODAY).media, [], "النسخ لا ينقل الوسائط");
});

test("إنجاز: تعليق كل وسيط (النوع والوسم ومن رفعه)، والمقطع «مقطع فيديو (المدة)»، و9 في كل صفحة PDF", () => {
  assert.equal(SRP.caption({ kind: "image", tag: "خطيب", by: "منسق" }, 0), "صورة 1 · الوسم: خطيب · رفعها: المنسق");
  assert.equal(SRP.caption({ kind: "video", dur: 83, by: "خطيب" }, 3), "مقطع فيديو (1:23) · رفعها: الخطيب");
  assert.deepEqual(SRP.pages([...Array(20).keys()]).map(p => p.length), [9, 9, 2]);
  assert.deepEqual(SRP.media({ data: { media: [{ path: "a" }, { path: "" }, null] } }), [{ path: "a" }]);
  const ui = rd("src/modules/add186.js");
  assert.match(ui, /<video src=.*controls playsinline/, "مشغّل فيديو داخل المراجعة");
  assert.match(ui, /srpMediaSheets/); assert.doesNotMatch(ui, /المرفقات: \$\{\(d\.files/, "سطر «المرفقات: ن ملف» استُبدل");
});

test("الخادم: المرفق من مجلد الحساب أو حساب في الجالية نفسها، والوسم من القائمة، والإضافة اللاحقة لغير المعتمد وللخطيب لتقاريره", () => {
  const m = rd("docs/migrations/2026-11-29_sermon_report_photos.sql");
  assert.match(m, /o\.id::text = split_part\(x, '\/', 2\) and o\.comm = a\.comm/);
  assert.match(m, /if exists \(select 1 from jsonb_array_elements_text\(fl\) x where not sr_path_ok\(a, x\)\)/, "الملفات الأخرى بالقاعدة نفسها");
  assert.match(m, /tg not in \('خطيب', 'حضور', 'درس', 'أخرى'\)/);
  assert.match(m, /x ~ '\\\.\(mp4\|mov\)\$' then 'video'/);
  assert.match(m, /'by', who/); assert.match(m, /who text := case when a\.role = 'شيخ' then 'خطيب' else 'منسق' end/);
  assert.match(m, /if a\.role = 'شيخ' and not pa_lect_match\(r\.khatib, a\.name\) then raise exception 'هذا التقرير لخطيب آخر'/);
  assert.match(m, /if r\.status = 'معتمد' then raise exception/);
  assert.match(m, /select \* into r from sermon_reports where id = p_id and comm = a\.comm for update;/);
  assert.match(m, /jsonb_array_length\(out\) > 30/);
  assert.doesNotMatch(m, /create (table|policy)|alter table/i, "إضافية: لا مساس بالجدول ولا بسياساته");
});

test("التراجع يعيد الدالتين كما طُبّقتا حرفيًا من الـmigration الأولى", () => {
  const first = rd("docs/migrations/2026-11-29_sermon_reports.sql"), rb = rd("docs/migrations/2026-11-29_sermon_report_photos.rollback.sql");
  for (const n of ["portal_me_sreport_ctx", "portal_me_sreport"]) { const body = first.match(new RegExp("create or replace function public\\." + n + "\\(.*?\\$f\\$;", "s"))[0]; assert.ok(rb.includes(body), n); }
  assert.match(rb, /drop function if exists public\.portal_me_sreport_media/); assert.doesNotMatch(rb, /data\s*-\s*'media'|update public\.sermon_reports/, "لا يحذف وسائط محفوظة");
});

test("دالة الرفع (غير منشورة): تقبل mp4 وmov حتى 50 م.ب، و«ملفات أخرى» في البوابة للصوت وPDF بلا كاميرا", () => {
  const f = rd("supabase/functions/portal-upload/index.ts");
  assert.match(f, /"video\/mp4": "mp4", "video\/quicktime": "mov"/); assert.match(f, /const max = \(big \? 50 : 10\) \* MB;/);
  const p = rd("portal.html");
  assert.match(p, /aud==2\?'application\/pdf,audio\/\*" data-aud="2'/); assert.match(p, /\(aud==2\?'':'<label class="att-b">/);
});
