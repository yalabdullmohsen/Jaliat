// v770: المتأخر المعروض متأخر فعلًا. الرد على كتاب مسجل لا يُطلب تسجيله، وطلب لا يحتاج موافقة لا يُطلب ربطه برقمها، وما عند الجهة ليس بلا رد منا
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const D = path.join(__dirname, "../../docs/migrations"), L = fs.readdirSync(D).filter(f => /^\d{4}.*\.sql$/.test(f) && !/_down\.sql$/.test(f)).sort();
/* آخر ترحيل يعيد كتابة النص نفسه يجب أن يُبقي الشرط */
const last = re => L.map(f => fs.readFileSync(path.join(D, f), "utf8")).filter(s => re.test(s)).pop();
test("«ربط رقم الموافقة» لما يحتاج موافقة فقط", () => assert.match(last(/then 'ربط رقم الموافقة'/), /in \('جديد', 'تجديد', 'نشاط غير مسجل'\) then 'ربط رقم الموافقة'/));
test("رد بالموافقة على كتاب مسجل: لا إجراء", () => assert.match(last(/then 'تسجيل الموافقة'/), /pa\.no is not null then NONE when w\.kind = 'موافقة' then 'تسجيل الموافقة'/));
test("طلب كتابه عند الجهة ليس التزامًا ولا تنبيه رادار، والمستثنى وما وصل رده وما بقي له درس بلا كتاب يبقى", () => { const s = last(/function public\.req_at_agency/);
  assert.match(s, /count\(distinct i\.v\)[\s\S]*>= jsonb_array_length\(p->'acts'\)/); assert.match(s, /l\.j->'cut' is not null or exists/);
  assert.equal((last(/obligations_list\(\)/).match(/not req_at_agency\(q\.status, q\.data\)/g) || []).length, 2, "الالتزامات والرادار من المصدر نفسه"); });
test("«تسجيل الأنشطة» لا يُطلب لما صدر تصريحه الساري ولا لحجز قاعة، والعنوان العام لا يُخفى", () => { const s = last(/تسجيل الأنشطة من الموافقة'/); assert.match(s, /and nx\.why is null then 'تسجيل الأنشطة من الموافقة'/);
  assert.match(s, /not coalesce\(bp\.revoked, false\) and bp\.data->'book'/); assert.match(s, /~ 'حجز' and \(/); });
test("إشغال القاعة في البوابة يشمل ما وصل رده بكتاب رسمي ولم يُسجَّل حجزًا بعد، بلا رقم كتاب ولا جهة", () => { const s = last(/function public\.portal_me_hall_busy/); assert.match(s, /r\.kind = 'booking_sync' and r\.state = 'open'/); assert.match(s, /jsonb_build_object\('hall', x\.hall, 'from', [^)]*\), 'to', [^)]*\)\)/); });
test("كتابنا الصادر لا يُشعر به اعتذارًا ولا كتابًا جديدًا", () => { const s = last(/ev_wq_doc\(\)/); assert.match(s, /if new\.dir = 'out' and not coalesce\(new\.approval,false\) then return null/); });
test("تنبيه انقطاع وثيقة في الدوام وحده، ولا ينبّه من زامن اليوم", () => { const s = last(/wqx_health_tick\(\)/); assert.match(s, /between 0 and 4 and extract\(hour from k\) between 11 and 13/); assert.match(s, /last_ok < k::date::timestamp at time zone 'Asia\/Kuwait'/); assert.match(s, /if duty and pend > 0/); });
test("الطلب الوارد المتأخر له تنبيه واحد يذكر رقمه", () => { const s = last(/jln_section_daily_alert\(\)/); assert.match(s, /string_agg\('ط-' \|\| no/); assert.match(s, /b := \$b\$from requests where status = 'قيد المراجعة' and created_at/); });
test("كتاب صادر بلا رد لا يظهر «تم الرد»", () => { const s = last(/وصل رد على الكتاب/); assert.match(s, /v\.dir <> 'out'\)\) then 'وصل رد' else/); assert.match(last(/أُرسل، لا رد مسجل/), /tx_rows/); assert.match(s, /'وصل رد على الكتاب' else 'لا رد مسجل على الكتاب' end/); });
test("كتاب مرسل تجاوز مهلته بلا رد يُتابع، إلا ما يتابعه طلب المنسق", () => { const s = last(/v777a/); assert.match(s, /or sla_at\(\(select sla_rule\('wq\.out', 14\)\), w\.dt\) < td/); assert.match(s, /lt->>'id' = w\.id/); });
test("رد القاعات «متاح» موافقة و«غير متاح» اعتذار", () => { const s = last(/v779a: /); assert.match(s, /تاريخ الحجز \[0-9\/ \]\{6,16\}م\? \?متاح\)/); assert.match(s, /غير متاح/); });
test("«ليس لديها مانع» موافقة، و«ما عدا» جزئية", () => { const s = last(/v779b: /); assert.match(s, /ليس لدي\[\^ \]\* \(اي \)\?مانع/); assert.match(s, /o <> 'موافقة جزئية'/); });
test("تصريح يخالف نشاطه أو بلا وقت يظهر في التعارضات", () => { const s = last(/v780b: /); assert.match(s, /'permit_act'/); assert.match(s, /y\.bl or y\.bt or y\.nt/); });
test("«بعد التراويح» في التصريح ليس تصريحًا بلا وقت", () => { assert.match(last(/v780d: /), /\[0-9\]\|بعد\|قبل\|بين/); });
test("مرشّحات وثيقة الثقيلة تُحسب بعد الفحوص الرخيصة", () => { const s = last(/v780e: /); assert.match(s, /wq_is_jaliyat\(text, text\) cost 5000/); assert.match(s, /wq_note_reply\(public\.watheqa_docs\) cost 20000/); });
test("رد الجهة على كتاب من كتبنا لا يُسقطه مرشّح الصلة، وما لم يدخل يظهر في التعارضات", () => {
  const g = last(/v780g: /); assert.match(g, /coalesce\(m ->> .body., old\.body\)/); assert.match(g, /كتابنا رقم/); assert.match(g, /w\.dir = 'out'/);
  assert.match(last(/v780h: /), /'wq_unread'/); });
test("نسيت كلمة المرور: لا تُطبق إلا بموافقة المالك، ولا تبقى بصمة بعد القرار", () => { const s = last(/function public\.staff_pw_decide/); assert.match(s, /if not is_owner\(\) then raise/); assert.match(s, /for update;/); assert.match(s, /pass_hash = null, decided_by = auth\.uid\(\)/); assert.match(s, /pid = private\.owner_id\(\) then return/); });
test("ردود كتبنا تُعرف للدفعة مرة واحدة، وفي مساري الحفظ معًا (واقعة 28/12: مهلة الحفظ أسقطت رد حلقة الشباب)", () => { const s = last(/v786a: /);
  for (const f of ["wqx_ingest_raw", "wq_docs_merge"]) assert.match(s, new RegExp("public\\." + f + "\\(")); assert.match(s, /refs := private\.wq_reply_refs\(p_docs\)/); assert.match(s, /refs := private\.wq_reply_refs\(p_rows\)/); assert.match(s, /ref := refs ->> \(d ->> 'id'\)/); });
test("إشعارات البوابة: الخطيب يرى الخطب وحدها وملاحظته وحده، وخطأ الإشعار لا يوقف العمل", () => { const s = last(/v788a \(أمر/); assert.match(s, /a\.role in \('منسق', 'نائب'\)\s+or \(a\.role = 'شيخ' and n\.serm and \(n\.who = ''/); assert.match(s, /new\.kind = 'lesson'/); assert.equal((s.match(/exception when others then raise warning/g) || []).length, 3);
  assert.match(fs.readFileSync(path.join(__dirname, "../../sw.js"), "utf8"), /permits\$\|n\\\//); });
