-- v715b: 1) نتيجة «مزامنة الآن»: منذ صار مسار وثيقة الجديد هو الأساسي (11/12) لا تُكتب دورات في السجل القديم، فكانت كل مزامنة ناجحة تُسجَّل «غير متحقق».
--    يُقرأ الحكم من الخام نفسه: ما وصل بعد التقاط الطلب. تعذّر نهائي = جزئية، وما زال في الطابور = مرفقات معلّقة، وإلا مكتملة. لا يتغيّر إعداد الجدولة.
select private.fn_patch('public.wq_sync_close_from_settings()'::regprocedure, $q$    update watheqa_sync_requests set status = 'done', outcome = coalesce(oc, 'unverified')$q$,
$q$    if oc is null and (select value ->> 'mode' from settings where key = 'wqx_cfg') = 'primary' then
      select case when bool_or(r.status = 'dead') then 'partial' when bool_or(r.status in ('new', 'retry') or a.doc_id is not null) then 'att_pending' else 'complete' end into oc
        from public.wqx_raw r left join public.wq_att_queue a on a.doc_id = r.doc_id and a.state in ('temp_failed', 'in_progress') where r.last_seen >= coalesce(run.claimed_at, last - interval '15 minutes');
    end if;
    update watheqa_sync_requests set status = 'done', outcome = coalesce(oc, 'unverified')$q$);
-- 2) حجز مؤكد مضى يومه انتهى: يُصنَّف في لوحة المراجعة مع المنتهية، وحالته وتاريخه في السجل كما هما. المبدئي وما بلا موافقة يبقيان للمراجعة بقرار وسبب (القاعدة القائمة)
select private.fn_patch('public.booking_board()'::regprocedure, $q$case when b.status = 'مؤكد' then 'approved'$q$, $q$case when b.status = 'مؤكد' and b.day < t.t then 'closed' when b.status = 'مؤكد' then 'approved'$q$);
