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
