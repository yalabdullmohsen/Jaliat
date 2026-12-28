-- v771a: «تسجيل الأنشطة من الموافقة» لما ينقصه فعلًا (28/12/2026): كان يُطلب لموافقات صدرت بها تصاريح أو سُجلت أنشطتها برقم كتاب الطلب، ولحجوزات القاعات.
-- الموافقة على درس بلا نشاط ولا تصريح تبقى ظاهرة. قراءة فقط، لا يمس صفًا. التراجع: 2026-12-28_v771a_down.sql
do $do$ declare d text := pg_get_functiondef('public.tx_rows(text)'::regprocedure); a text; b text;
begin
  a := $a$when coalesce(s.nall, 0) = 0 then 'بلا أنشطة مسجلة'$a$;
  b := $b$when coalesce(s.nall, 0) = 0 and nx.why is null then 'بلا أنشطة مسجلة'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v771a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when coalesce(s.nall, 0) = 0 then sla_at($a$;
  b := $b$when coalesce(s.nall, 0) = 0 and nx.why is null then sla_at($b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v771a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when coalesce(s.nall, 0) = 0 then 'تسجيل الأنشطة من الموافقة'$a$;
  b := $b$when coalesce(s.nall, 0) = 0 and nx.why is null then 'تسجيل الأنشطة من الموافقة'$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v771a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$when coalesce(s.nall, 0) = 0 then 'لا نشاط في النظام يحمل رقم هذه الموافقة'$a$;
  b := $b$when coalesce(s.nall, 0) = 0 then coalesce(nx.why, 'لا نشاط في النظام يحمل رقم هذه الموافقة')$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v771a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  a := $a$from X x join AP a on x.src = 'approval' and a.no = x.ano
    left join W w on w.id = x.wid left join TR tr on tr.wq_id = x.wid$a$;
  b := $b$from X x join AP a on x.src = 'approval' and a.no = x.ano
    left join W w on w.id = x.wid left join TR tr on tr.wq_id = x.wid
    left join lateral (select case when exists (select 1 from permits bp where not coalesce(bp.revoked, false) and bp.data->'book'->>'no' in (a.no, (select z.no from W z where z.id = w.parent))) then 'صدرت تصاريح بهذه الموافقة'
      when exists (select 1 from A ax join W z on z.id = w.parent where ax.doc = z.no) then 'أنشطتها مسجلة برقم كتاب الطلب'
      when concat(w.subj, a.subj) ~ 'حجز' and (concat(w.subj, a.subj) !~ '(درس|دروس|محاضر|دور|حلق|ندو)' or exists (select 1 from B b where b.data->>'watheqa_id' = x.wid or b.data->>'watheqa_no' = a.no or b.data->'watheqa_docs' ? a.no)) then 'موافقة على حجز قاعة، تُتابع في الحجوزات' end why) nx on true$b$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v771a: النص المتوقع غير موجود مرة واحدة: %', left(a, 60); end if; d := replace(d, a, b);
  execute d; end $do$;
