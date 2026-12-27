do $$ declare j jsonb; k uuid[] := array['10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002']::uuid[]; c text := '00000000-0000-0000-0000-00000000000'; begin
  j := public.portal_me_permit_seen(c || '1'); if j <> '{"ok":true,"seen":[]}' then raise exception 'البداية: %', j; end if;
  perform public.portal_me_permit_seen(c || '1', k); j := public.portal_me_permit_seen(c || '1', k);
  if j->'seen' <> '["10000000-0000-0000-0000-000000000001"]' then raise exception 'جالية أخرى أو تكرار: %', j; end if;
  if jsonb_array_length(public.portal_me_permit_seen(c || '2')->'seen') <> 0 then raise exception 'رؤية المنسق أخفته عن النائب'; end if;
  if public.portal_me_permit_seen(c || '3', k)->>'ok' <> 'false' then raise exception 'خطيب'; end if;
  begin perform public.portal_me_permit_seen('x'); raise exception 'بلا جلسة'; exception when others then if sqlerrm = 'بلا جلسة' then raise; end if; end;
  if has_table_privilege('anon', 'private.portal_permit_seen', 'select') then raise exception 'الجدول مكشوف'; end if;
end $$;
