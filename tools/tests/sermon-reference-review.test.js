const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const js=fs.readFileSync("src/modules/add440.js","utf8");
const sql=fs.readFileSync("docs/migrations/2026-12-20_sermon_reference_review.sql","utf8");
test("مرجع الجمعة وملفه داخل القسم الخاص ولا يرسلان إلى محرك التفريغ أو مزود خارجي",()=>{
 for(const x of ["private.sermon_ref_version","enable row level security","private.injaz_can_officially_approve(d)","v.dept=d","2097152"])assert.ok(sql.includes(x),x);
 assert.doesNotMatch(sql,/http_post|sermon_call|portal_notify/i);
 assert.doesNotMatch(js,/fetch\(|https?:\/\/(?!www\.w3\.org)|sermon-transcribe|staff_topic_save/);
});
test("المقارنة مربوطة بتسجيل الجمعة ونسخة المرجع وشاهدين حرفيين",()=>{
 assert.match(sql,/r\.id=p_rec and r\.dept=d and r\.kind='sermon'/);
 assert.match(sql,/v\.id=p_ref and v\.dept=d and v\.fri=c\.fri/);
 assert.match(sql,/strpos\(t\.body,btrim\(p_ref_quote\)\)/);
 assert.match(sql,/strpos\(coalesce\(case when p_source='transcript'/);
 assert.match(js,/مرتبطة بنسخة سابقة/);
 assert.match(js,/لا يوجد تفريغ أو ترجمة متاحة/);
 assert.match(fs.readFileSync("src/modules/add43.js","utf8"),/ليس قرارًا معتمدًا/);
});
test("الواجهة تمنع تحديث نافذة مختلفة بعد تبديل الحساب أو القسم أو الموضوع",()=>{
 assert.match(js,/SRF===c&&S\.form===c\.form&&aprScope\(\)===c\.scope/);
 assert.match(js,/seq!==c\.seq/);
});
