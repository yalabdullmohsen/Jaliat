-- v246: اختبار تطابق الأعداد لكل تصنيف بين الرادار والالتزامات وصندوق عملي ومركز المعاملات ولوحة القيادة.
-- يُنفَّذ على الإنتاج بتقليد المدير داخل DO block ينتهي بـ raise exception (لا يُحفظ شيء، أعداد مجمعة فقط).
-- «صندوق عملي» (add231) يُبنى في الواجهة من obligations_list نفسها، فعدّه = عدّ الالتزامات للتصنيف نفسه.
-- النتيجة PARITY-OK إن تطابقت كل المفاهيم المشتركة، وإلا PARITY-FAIL مع الأعداد.
do $T$
declare ua uuid := (select id from profiles where active and role = 'admin' and dept = 'com_m' limit 1);
  t date := (now() at time zone 'Asia/Kuwait')::date; ex jsonb;
  ap_r int; ap_o int; ap_t int; rq_r int; rq_o int; rq_t int; rq_x int; hist int; rev int; clo int; ok boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', ua::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', ua::text, true); execute 'set local role authenticated';
  -- 1) موافقة بلا تصريح تجاوزت المدة (متأخرة فعليًا)
  select count(*) into ap_r from radar_items() where kind = 'approval_no_permit';
  select count(*) into ap_o from obligations_list() where kind = 'approval_no_permit' and due < t;
  select count(*) into ap_t from tx_list_cls('{"limit":5000}') where src = 'approval' and cls = 'late' and status = 'بانتظار التصريح';
  -- 2) طلب منسق بلا بت تجاوز المدة (متأخرة فعليًا)
  select count(*) into rq_r from radar_items() where kind = 'coord_request' and view = 'inbox';
  select count(*) into rq_o from obligations_list() where kind = 'request_reply' and view = 'inbox' and due < t;
  select count(*) into rq_t from tx_list_cls('{"limit":5000}') where src = 'request' and cls = 'late';
  ex := exec_dashboard();
  rq_x := coalesce((jsonb_path_query_first(ex, 'strict $.**.req_late.n'))::text::int, -1);
  -- 3) التصنيفات الأخرى (مركز المعاملات مصدرها الوحيد اليوم)
  select count(*) filter (where cls = 'hist'), count(*) filter (where cls = 'review'), count(*) filter (where cls = 'closed') into hist, rev, clo
    from tx_list_cls('{"limit":5000, "closed":true}');
  execute 'reset role';
  ok := ap_r = ap_o and ap_o = ap_t and rq_r = rq_o and rq_o = rq_t and rq_t = rq_x;
  raise exception '% | متأخرة: موافقة بلا تصريح رادار=% التزامات/صندوق عملي=% معاملات=% | طلب منسق رادار=% التزامات/صندوق عملي=% معاملات=% لوحة القيادة=% | تاريخية=% تحتاج مراجعة=% مغلقة إداريًا=%',
    case when ok then 'PARITY-OK' else 'PARITY-FAIL' end, ap_r, ap_o, ap_t, rq_r, rq_o, rq_t, rq_x, hist, rev, clo;
end $T$;
