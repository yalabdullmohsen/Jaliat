-- تراجع v712h وv715b: تعود القراءات منفردة، ويعود تصنيف الحجز ونتيجة المزامنة كما كانا. لا بيانات تُمس. ما بعد v715e: نتيجة no_new تُطبع قبلها، فيُبحث عن الصيغتين.
revoke execute on function public.read_pack(jsonb) from authenticated;
select private.fn_patch('public.booking_board()'::regprocedure, $q$case when b.status = 'مؤكد' and b.day < t.t then 'closed' when b.status = 'مؤكد' then 'approved'$q$, $q$case when b.status = 'مؤكد' then 'approved'$q$);
do $d$ declare s text := pg_get_functiondef('public.wq_sync_close_from_settings()'::regprocedure); a int := position($q$    if oc is null and (select value ->> 'mode'$q$ in s); b int; e text := $q$last - interval '15 minutes');
    end if;
$q$; begin
  b := position(e in s); if a = 0 or b <= a then raise exception 'لم يوجد موضع v715b'; end if;
  execute left(s, a - 1) || substr(s, b + length(e)); end $d$;
